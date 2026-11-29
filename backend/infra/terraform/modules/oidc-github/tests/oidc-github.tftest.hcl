# Tests for the oidc-github module with mocked providers: they touch neither AWS nor a backend. The policies
# are built with jsonencode, so the assertions read the real documents.
# Run: terraform init -backend=false && terraform test

mock_provider "aws" {
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "111111111111" }
  }
}

variables {
  name_prefix           = "nt-dev"
  github_repository     = "acme/node-template"
  github_environment    = "dev"
  state_bucket          = "nt-dev-tfstate"
  artifacts_bucket_arn  = "arn:aws:s3:::nt-dev-artifacts"
  artifacts_kms_key_arn = "arn:aws:kms:us-east-1:111111111111:key/artifacts"
  ecr_repository_arns = [
    "arn:aws:ecr:us-east-1:111111111111:repository/nt-dev/identity",
    "arn:aws:ecr:us-east-1:111111111111:repository/nt-dev/tasks",
  ]
}

run "the_deploy_role_pushes_only_to_the_given_repositories" {
  command = plan

  assert {
    condition     = tolist(one([for statement in jsondecode(aws_iam_role_policy.deploy.policy).Statement : statement.Resource if statement.Sid == "EcrPush"])) == tolist(var.ecr_repository_arns)
    error_message = "The deploy role pushes to exactly the repositories of the global stack."
  }

  assert {
    condition = alltrue([
      for policy in [aws_iam_role_policy.deploy.policy, aws_iam_role_policy.publish.policy] : alltrue([
        for statement in jsondecode(policy).Statement :
        !contains(flatten([statement.Action]), "ecr:CreateRepository")
      ])
    ])
    error_message = "No pipeline role creates repositories: the global stack owns them."
  }

  assert {
    condition = alltrue([
      for statement in jsondecode(aws_iam_role_policy.publish.policy).Statement :
      !anytrue([for action in flatten([statement.Action]) : startswith(action, "ecr:")])
    ])
    error_message = "The publish role only uploads mobile builds: images are pushed by the deploy role."
  }
}

run "the_deploy_role_uses_a_key_only_for_its_state_bucket" {
  command = plan

  assert {
    condition = one([for statement in jsondecode(aws_iam_role_policy.deploy.policy).Statement : statement.Condition if statement.Sid == "StateKey"]) == {
      StringEquals = { "kms:ViaService" = "s3.us-east-1.amazonaws.com" }
      StringLike   = { "kms:EncryptionContext:aws:s3:arn" = ["arn:aws:s3:::nt-dev-tfstate", "arn:aws:s3:::nt-dev-tfstate/*"] }
    }
    error_message = "The state key is used only through S3 of the region and only for the state bucket."
  }

  assert {
    condition     = toset(one([for statement in jsondecode(aws_iam_role_policy.deploy.policy).Statement : statement.Action if statement.Sid == "StateKey"])) == toset(["kms:Decrypt", "kms:GenerateDataKey"])
    error_message = "The state key grants only decrypt and data keys."
  }
}

run "each_role_trusts_one_repository_environment_and_workflow" {
  command = plan

  variables {
    create_provider       = false
    existing_provider_arn = "arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com"
    create_pr_plan_role   = true
  }

  assert {
    condition = alltrue([
      for role in concat([aws_iam_role.deploy, aws_iam_role.publish, aws_iam_role.web], values(aws_iam_role.plan)) :
      jsondecode(role.assume_role_policy).Statement[0].Principal.Federated == var.existing_provider_arn &&
      jsondecode(role.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
    ])
    error_message = "Each role trusts only the GitHub provider and audience."
  }

  assert {
    condition = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Condition == {
      StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:sub" = "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/deploy.yml@refs/heads/main"
      }
    }
    error_message = "The deploy role trusts the dev environment only for deploy.yml on main."
  }

  assert {
    condition = jsondecode(aws_iam_role.plan["plan"].assume_role_policy).Statement[0].Condition == {
      StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:sub" = "repo:acme/node-template:environment:dev-plan:job_workflow_ref:acme/node-template/.github/workflows/deploy.yml@refs/heads/main"
      }
    }
    error_message = "The plan role trusts the dev-plan environment only for deploy.yml on main."
  }

  assert {
    condition = jsondecode(aws_iam_role.plan["pr_plan"].assume_role_policy).Statement[0].Condition == {
      StringEquals = { "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com" }
      StringLike   = { "token.actions.githubusercontent.com:sub" = "repo:acme/node-template:pull_request:job_workflow_ref:acme/node-template/.github/workflows/plan-pr.yml@*" }
    }
    error_message = "The PR plan role trusts pull requests only through plan-pr.yml."
  }

  assert {
    condition     = jsondecode(aws_iam_role.web.assume_role_policy).Statement[0].Condition.StringLike["token.actions.githubusercontent.com:sub"] == "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/publish-web.yml@*"
    error_message = "The web role trusts only publish-web.yml in its environment."
  }

  assert {
    condition     = jsondecode(aws_iam_role.publish.assume_role_policy).Statement[0].Condition.StringLike["token.actions.githubusercontent.com:sub"] == "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/mobile-release.yml@*"
    error_message = "The publish role trusts only mobile-release.yml in its environment."
  }

  assert {
    condition = toset(one([
      for statement in jsondecode(aws_iam_role_policy.web.policy).Statement : statement.Action if statement.Sid == "WebObjects"
    ])) == toset(["s3:PutObject", "s3:DeleteObject", "s3:GetObject", "s3:GetObjectTagging", "s3:PutObjectTagging"])
    error_message = "The web role uploads, removes source maps and tags the files a release drops as stale."
  }
}

run "every_role_carries_the_boundary_that_protects_trust_and_boundary" {
  command = plan

  variables {
    create_pr_plan_role = true
  }

  assert {
    condition = alltrue([
      for role in concat([aws_iam_role.deploy, aws_iam_role.publish, aws_iam_role.web], values(aws_iam_role.plan)) :
      role.permissions_boundary == "arn:aws:iam::111111111111:policy/nt-dev-github-boundary"
    ])
    error_message = "Every pipeline role carries the boundary."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyOwnTrustAndBoundary"
      Effect   = "Deny"
      Action   = ["iam:UpdateAssumeRolePolicy", "iam:PutRolePermissionsBoundary", "iam:DeleteRolePermissionsBoundary", "iam:DeleteRole"]
      Resource = "arn:aws:iam::111111111111:role/nt-dev-github-*"
    })
    error_message = "The boundary denies changing the trust or the boundary of any pipeline role."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyBoundaryChange"
      Effect   = "Deny"
      Action   = ["iam:CreatePolicyVersion", "iam:DeletePolicy", "iam:DeletePolicyVersion", "iam:SetDefaultPolicyVersion"]
      Resource = "arn:aws:iam::111111111111:policy/nt-dev-github-boundary"
    })
    error_message = "The boundary denies changing itself."
  }
}

run "the_plan_roles_have_no_write_action" {
  command = plan

  variables {
    create_pr_plan_role       = true
    pr_plan_denied_state_keys = ["us-east-1/edge/terraform.tfstate", "us-east-1/services/notifications/terraform.tfstate"]
  }

  assert {
    condition = alltrue(flatten([
      for policy in values(aws_iam_role_policy.plan) : [
        for statement in jsondecode(policy.policy).Statement : [
          for action in flatten([statement.Action]) :
          statement.Effect == "Deny" || can(regex("^(s3:(Get|List)[A-Za-z]*|kms:Decrypt|secretsmanager:GetSecretValue)$", action))
        ]
      ]
    ]))
    error_message = "The plan roles allow only reads of the states, their key and the origin secret."
  }

  assert {
    condition     = alltrue([for attachment in values(aws_iam_role_policy_attachment.plan) : attachment.policy_arn == "arn:aws:iam::aws:policy/ReadOnlyAccess"])
    error_message = "The plan roles get only the AWS read-only managed policy."
  }

  assert {
    condition = contains(jsondecode(aws_iam_role_policy.plan["pr_plan"].policy).Statement, {
      Sid      = "DenyStatesWithOriginSecrets"
      Effect   = "Deny"
      Action   = ["s3:GetObject", "s3:GetObjectVersion"]
      Resource = ["arn:aws:s3:::nt-dev-tfstate/us-east-1/edge/terraform.tfstate", "arn:aws:s3:::nt-dev-tfstate/us-east-1/services/notifications/terraform.tfstate"]
    })
    error_message = "The PR plan role cannot read the states that hold X-Origin-Verify."
  }

  assert {
    condition     = !contains([for statement in jsondecode(aws_iam_role_policy.plan["plan"].policy).Statement : statement.Sid], "DenyStatesWithOriginSecrets")
    error_message = "The preview plan role reads every state."
  }
}

run "only_the_preview_plan_role_reads_the_origin_secret" {
  command = plan

  variables {
    create_pr_plan_role = true
  }

  assert {
    condition = contains(jsondecode(aws_iam_role_policy.plan["plan"].policy).Statement, {
      Sid      = "OriginVerifySecretRead"
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = "arn:aws:secretsmanager:us-east-1:111111111111:secret:nt-dev-*/origin-verify-*"
    })
    error_message = "The preview plan role reads the X-Origin-Verify secret that the edge and real-time service plans read."
  }

  assert {
    condition = contains(jsondecode(aws_iam_role_policy.plan["plan"].policy).Statement, {
      Sid      = "OriginVerifySecretKey"
      Effect   = "Allow"
      Action   = ["kms:Decrypt"]
      Resource = "arn:aws:kms:us-east-1:111111111111:key/*"
      Condition = {
        StringEquals = { "kms:ViaService" = "secretsmanager.us-east-1.amazonaws.com" }
        StringLike   = { "kms:EncryptionContext:SecretARN" = "arn:aws:secretsmanager:us-east-1:111111111111:secret:nt-dev-*/origin-verify-*" }
      }
    })
    error_message = "The preview plan role decrypts only through Secrets Manager and only for the origin secret."
  }

  assert {
    condition = alltrue([
      for statement in jsondecode(aws_iam_role_policy.plan["pr_plan"].policy).Statement :
      !contains(flatten([statement.Action]), "secretsmanager:GetSecretValue")
    ])
    error_message = "The pull request plan role never reads the origin secret."
  }
}

run "the_boundary_keeps_the_plan_roles_read_only" {
  command = plan

  variables {
    create_pr_plan_role = true
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyPlanRolePolicyChange"
      Effect   = "Deny"
      Action   = ["iam:PutRolePolicy", "iam:DeleteRolePolicy", "iam:AttachRolePolicy", "iam:DetachRolePolicy"]
      Resource = ["arn:aws:iam::111111111111:role/nt-dev-github-plan", "arn:aws:iam::111111111111:role/nt-dev-github-pr-plan"]
    })
    error_message = "No pipeline role can give the plan roles a write permission."
  }
}

run "only_a_role_that_asks_for_it_gets_the_pr_plan_role" {
  command = plan

  assert {
    condition     = keys(aws_iam_role.plan) == ["plan"] && output.pr_plan_role_arn == null
    error_message = "Without create_pr_plan_role there is no PR plan role."
  }
}
