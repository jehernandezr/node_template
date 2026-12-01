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
      StringLike   = { "token.actions.githubusercontent.com:sub" = ["repo:acme/node-template:pull_request:job_workflow_ref:acme/node-template/.github/workflows/plan-pr.yml@*"] }
    }
    error_message = "The PR plan role trusts pull requests only through plan-pr.yml, on any ref, because a pull request ref is not fixed."
  }

  assert {
    condition = jsondecode(aws_iam_role.web.assume_role_policy).Statement[0].Condition == {
      StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:sub" = "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/publish-web.yml@refs/heads/main"
      }
    }
    error_message = "The web role trusts only publish-web.yml on main in its environment."
  }

  assert {
    condition = jsondecode(aws_iam_role.publish.assume_role_policy).Statement[0].Condition == {
      StringEquals = { "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com" }
      StringLike = { "token.actions.githubusercontent.com:sub" = [
        "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/mobile-release.yml@refs/heads/main",
        "repo:acme/node-template:environment:dev:job_workflow_ref:acme/node-template/.github/workflows/mobile-release.yml@refs/tags/mobile-v*",
      ] }
    }
    error_message = "The publish role trusts only mobile-release.yml on main or a mobile-v* tag in its environment."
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
      Action   = ["iam:UpdateAssumeRolePolicy", "iam:PutRolePermissionsBoundary", "iam:DeleteRole"]
      Resource = "arn:aws:iam::111111111111:role/nt-dev-github-*"
    })
    error_message = "The boundary denies changing the trust or the boundary of any pipeline role."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyPipelinePolicyChange"
      Effect   = "Deny"
      Action   = ["iam:CreatePolicyVersion", "iam:DeletePolicy", "iam:DeletePolicyVersion", "iam:SetDefaultPolicyVersion"]
      Resource = "arn:aws:iam::111111111111:policy/nt-dev-github-*"
    })
    error_message = "The boundary denies changing itself and the deploy policy."
  }
}

run "the_boundary_binds_every_role_the_pipeline_creates" {
  command = plan

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyRoleWithoutBoundary"
      Effect      = "Deny"
      Action      = ["iam:CreateRole", "iam:PutRolePolicy", "iam:AttachRolePolicy", "iam:PutRolePermissionsBoundary"]
      NotResource = "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"
      Condition   = { StringNotEquals = { "iam:PermissionsBoundary" = "arn:aws:iam::111111111111:policy/nt-dev-github-boundary" } }
    })
    error_message = "A pipeline role creates a role, or gives it a policy, only with this same boundary, whoever calls."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyRotationRoleWithoutBoundary"
      Effect   = "Deny"
      Action   = ["iam:CreateRole", "iam:PutRolePolicy", "iam:AttachRolePolicy", "iam:PutRolePermissionsBoundary"]
      Resource = "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"
      Condition = {
        StringNotEquals                = { "iam:PermissionsBoundary" = "arn:aws:iam::111111111111:policy/nt-dev-github-boundary" }
        "ForAllValues:StringNotEquals" = { "aws:CalledVia" = "cloudformation.amazonaws.com" }
      }
    })
    error_message = "Only CloudFormation creates the rotation role without the boundary."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyBoundaryRemoval"
      Effect   = "Deny"
      Action   = "iam:DeleteRolePermissionsBoundary"
      Resource = "*"
    })
    error_message = "No pipeline role removes the boundary of any role."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyPassRoleOutsidePrefix"
      Effect      = "Deny"
      Action      = "iam:PassRole"
      NotResource = ["arn:aws:iam::111111111111:role/nt-dev-*", "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"]
    })
    error_message = "A pipeline role passes only the roles of its environment and its rotation role."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid       = "DenyRotationRolePassOutsideCloudFormation"
      Effect    = "Deny"
      Action    = "iam:PassRole"
      Resource  = "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"
      Condition = { "ForAllValues:StringNotEquals" = { "aws:CalledVia" = "cloudformation.amazonaws.com" } }
    })
    error_message = "Only CloudFormation passes the rotation role."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyStackWithoutChangeSet"
      Effect   = "Deny"
      Action   = ["cloudformation:CreateStack", "cloudformation:UpdateStack", "cloudformation:CreateStackSet", "cloudformation:UpdateStackSet", "cloudformation:CreateResource", "cloudformation:UpdateResource"]
      Resource = "*"
    })
    error_message = "No pipeline role creates or updates a CloudFormation stack, stack set or Cloud Control resource directly."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid       = "DenyChangeSetOutsideServerlessRepo"
      Effect    = "Deny"
      Action    = "cloudformation:CreateChangeSet"
      Resource  = "*"
      Condition = { Bool = { "aws:ViaAWSService" = "false" } }
    })
    error_message = "A change set, which may create a role without the boundary, comes only from an AWS service: the Serverless Application Repository."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid       = "DenyTemplateOutsideServerlessRepo"
      Effect    = "Deny"
      Action    = "cloudformation:CreateChangeSet"
      Resource  = "*"
      Condition = { StringNotLike = { "cloudformation:TemplateUrl" = "https://awsserverlessrepo-changesets-*" } }
    })
    error_message = "A change set applies only a template of the Serverless Application Repository."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyForeignApplication"
      Effect      = "Deny"
      Action      = ["serverlessrepo:CreateCloudFormationChangeSet", "serverlessrepo:CreateCloudFormationTemplate"]
      NotResource = "arn:aws:serverlessrepo:*:297356786788:applications/*"
    })
    error_message = "The Serverless Application Repository applies only the AWS rotation applications."
  }
}

run "the_boundary_closes_the_iam_paths_around_it" {
  command = plan

  assert {
    condition = alltrue([
      for action in ["iam:CreateUser", "iam:AttachUserPolicy", "iam:PutUserPolicy", "iam:CreateGroup", "iam:AttachGroupPolicy", "iam:PutGroupPolicy", "iam:AddUserToGroup", "iam:CreateAccessKey", "iam:CreateLoginProfile", "iam:UpdateLoginProfile"] :
      contains(one([for statement in jsondecode(aws_iam_policy.boundary.policy).Statement : statement.Action if statement.Sid == "DenyUsersGroupsAndKeys" && statement.Effect == "Deny" && statement.Resource == "*"]), action)
    ])
    error_message = "No role inside the boundary creates or empowers an IAM user, group, access key or login profile."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyPolicyVersionOutsidePrefix"
      Effect      = "Deny"
      Action      = ["iam:CreatePolicyVersion", "iam:SetDefaultPolicyVersion"]
      NotResource = "arn:aws:iam::111111111111:policy/nt-dev-*"
    })
    error_message = "No role inside the boundary rewrites a policy outside its environment."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyRoleOutsidePrefix"
      Effect      = "Deny"
      Action      = ["iam:UpdateAssumeRolePolicy", "sts:AssumeRole"]
      NotResource = "arn:aws:iam::111111111111:role/nt-dev-*"
    })
    error_message = "No role inside the boundary changes the trust of, or assumes, a role outside its environment."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid         = "DenyForeignManagedPolicy"
      Effect      = "Deny"
      Action      = "iam:AttachRolePolicy"
      NotResource = "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"
      Condition = {
        ArnNotLike = { "iam:PolicyARN" = [
          "arn:aws:iam::111111111111:policy/nt-dev-*",
          "arn:aws:iam::aws:policy/AmazonECSInfrastructureRolePolicyForVpcLattice",
          "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole",
          "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
        ] }
      }
    })
    error_message = "A role inside the boundary attaches only the policies of its environment and the AWS managed ones the stacks name."
  }

  assert {
    condition     = one([for statement in jsondecode(aws_iam_policy.boundary.policy).Statement : statement.Resource if statement.Sid == "DenyRotationRoleForeignManagedPolicy" && statement.Condition["ForAllValues:StringNotEquals"]["aws:CalledVia"] == "cloudformation.amazonaws.com"]) == "arn:aws:iam::111111111111:role/serverlessrepo-nt-dev-*"
    error_message = "Only CloudFormation attaches another managed policy, and only to the rotation role."
  }

  assert {
    condition = one([for statement in jsondecode(aws_iam_policy.deploy.policy).Statement : statement.Condition if statement.Sid == "KnownPoliciesWithBoundary"]) == {
      StringEquals = { "iam:PermissionsBoundary" = "arn:aws:iam::111111111111:policy/nt-dev-github-boundary" }
      ArnLike = { "iam:PolicyARN" = [
        "arn:aws:iam::111111111111:policy/nt-dev-*",
        "arn:aws:iam::aws:policy/AmazonECSInfrastructureRolePolicyForVpcLattice",
        "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole",
        "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
      ] }
    }
    error_message = "The deploy role attaches a policy only to a role with the boundary and only a policy of the environment or a named AWS managed one."
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.deploy.policy).Statement, {
      Sid      = "KeyAliases"
      Effect   = "Allow"
      Action   = ["kms:CreateAlias", "kms:DeleteAlias", "kms:UpdateAlias"]
      Resource = "arn:aws:kms:*:111111111111:alias/nt-dev-*"
    })
    error_message = "The deploy role manages the key aliases of its environment, which carry no tag."
  }
}

run "the_deploy_role_gets_the_deploy_policy_and_the_optional_extras" {
  command = plan

  variables {
    deploy_policy_arns = ["arn:aws:iam::111111111111:policy/extra"]
  }

  assert {
    condition     = aws_iam_policy.deploy.name == "nt-dev-github-deploy" && aws_iam_role_policy_attachment.deploy_stacks.role == "nt-dev-github-deploy"
    error_message = "The module creates the deploy policy and attaches it to the deploy role."
  }

  assert {
    condition     = [for attachment in values(aws_iam_role_policy_attachment.deploy) : attachment.policy_arn] == ["arn:aws:iam::111111111111:policy/extra"]
    error_message = "deploy_policy_arns adds extra policies on top."
  }

  assert {
    condition     = jsondecode(aws_iam_policy.deploy.policy).Version == "2012-10-17" && length(jsondecode(aws_iam_policy.deploy.policy).Statement) > 0
    error_message = "The deploy policy renders from its template."
  }
}

run "staging_promotes_from_the_dev_repositories_and_packages" {
  command = plan

  variables {
    name_prefix             = "nt-staging"
    promotion_source_prefix = "nt-dev"
  }

  assert {
    condition     = one([for statement in jsondecode(aws_iam_role_policy.deploy.policy).Statement : statement.Resource if statement.Sid == "PromotionImages"]) == "arn:aws:ecr:us-east-1:*:repository/nt-dev/*" && one([for statement in jsondecode(aws_iam_role_policy.deploy.policy).Statement : statement.Resource if statement.Sid == "PromotionPackages"]) == "arn:aws:s3:::nt-dev-artifacts/*"
    error_message = "The staging deploy role reads the dev images and Lambda packages a promotion copies."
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

run "the_boundary_keeps_the_pipeline_role_policies_as_applied" {
  command = plan

  variables {
    create_pr_plan_role = true
  }

  assert {
    condition = contains(jsondecode(aws_iam_policy.boundary.policy).Statement, {
      Sid      = "DenyPipelineRolePolicyChange"
      Effect   = "Deny"
      Action   = ["iam:PutRolePolicy", "iam:DeleteRolePolicy", "iam:AttachRolePolicy", "iam:DetachRolePolicy"]
      Resource = "arn:aws:iam::111111111111:role/nt-dev-github-*"
    })
    error_message = "No pipeline role can change the policies of a pipeline role, its own included."
  }
}

run "only_a_role_that_asks_for_it_gets_the_pr_plan_role" {
  command = plan

  assert {
    condition     = keys(aws_iam_role.plan) == ["plan"] && output.pr_plan_role_arn == null
    error_message = "Without create_pr_plan_role there is no PR plan role."
  }
}
