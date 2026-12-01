# Plans the global stack with the real values of an environment and mocked providers. tf-validate.mjs runs it
# once per environment with -var-file common.tfvars and -var-file the stack's terraform.tfvars.

mock_provider "aws" {
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_resource "aws_iam_policy" {
    defaults = { arn = "arn:aws:iam::111111111111:policy/mocked" }
  }
  mock_data "aws_route53_zone" {
    defaults = { zone_id = "ZAPEX0000000000", name_servers = ["ns-1.example.test"] }
  }
}

run "plans_with_the_environment_values" {
  command = plan

  assert {
    condition     = aws_acm_certificate.cloudfront.domain_name == "api.${local.zone_name}" && local.zone_name == (var.environment == "prod" ? var.domain : "${var.environment}.${var.domain}")
    error_message = "The CloudFront certificate covers api.<zone>, and the zone is <environment>.<domain> outside prod."
  }

  assert {
    condition     = alltrue([for repository in aws_ecr_repository.service : startswith(repository.name, "${var.name_prefix}/")])
    error_message = "Every repository lives under the name_prefix of common.tfvars."
  }

  assert {
    condition     = alltrue([for service in var.realtime_services : contains(keys(aws_ecr_repository.service), service)])
    error_message = "Every service of realtime_services is a service of the environment."
  }

  assert {
    condition     = !contains(["staging", "prod"], var.environment) || (!aws_s3_bucket.artifacts.force_destroy && alltrue([for repository in aws_ecr_repository.service : !repository.force_delete]))
    error_message = "Staging and prod never delete the artifacts bucket or a repository with its content."
  }
}

run "the_pipeline_roles_have_their_trusts_deploy_policy_and_boundary" {
  command = plan

  assert {
    condition = module.oidc_github.trust_subjects == {
      deploy  = ["repo:${var.github_repository}:environment:${var.environment}:job_workflow_ref:${var.github_repository}/.github/workflows/deploy.yml@refs/heads/main"]
      plan    = ["repo:${var.github_repository}:environment:${var.environment}-plan:job_workflow_ref:${var.github_repository}/.github/workflows/deploy.yml@refs/heads/main"]
      pr_plan = ["repo:${var.github_repository}:pull_request:job_workflow_ref:${var.github_repository}/.github/workflows/plan-pr.yml@*"]
      publish = [for ref in ["refs/heads/main", "refs/tags/mobile-v*"] : "repo:${var.github_repository}:environment:${var.environment}:job_workflow_ref:${var.github_repository}/.github/workflows/mobile-release.yml@${ref}"]
      web     = ["repo:${var.github_repository}:environment:${var.environment}:job_workflow_ref:${var.github_repository}/.github/workflows/publish-web.yml@refs/heads/main"]
    }
    error_message = "The five trusts: deploy and plan on main, the PR plan role on any pull request ref (it is read-only), publish on main or a mobile-v* tag, web on main."
  }

  assert {
    condition = contains(jsondecode(module.oidc_github.deploy_policy).Statement, {
      Sid       = "RolesWithBoundary"
      Effect    = "Allow"
      Action    = ["iam:CreateRole", "iam:PutRolePolicy"]
      Resource  = "arn:aws:iam::123456789012:role/${var.name_prefix}-*"
      Condition = { StringEquals = { "iam:PermissionsBoundary" = "arn:aws:iam::123456789012:policy/${var.name_prefix}-github-boundary" } }
    })
    error_message = "The deploy policy creates roles of the environment only with the boundary."
  }

  assert {
    condition = [
      one([for statement in jsondecode(module.oidc_github.deploy_policy).Statement : statement.Condition.ArnLike["iam:PolicyARN"] if statement.Sid == "KnownPoliciesWithBoundary"]),
      one([for statement in jsondecode(module.oidc_github.boundary_policy).Statement : statement.Condition.ArnNotLike["iam:PolicyARN"] if statement.Sid == "DenyForeignManagedPolicy"]),
      ] == [for _ in range(2) : concat(
        ["arn:aws:iam::123456789012:policy/${var.name_prefix}-*"],
        [for name in ["AmazonECSInfrastructureRolePolicyForVpcLattice", "service-role/AWSLambdaVPCAccessExecutionRole", "service-role/AmazonECSTaskExecutionRolePolicy"] : "arn:aws:iam::aws:policy/${name}"],
    )]
    error_message = "The deploy policy and the boundary let a role get only the policies of the environment and the AWS managed ones the stacks name."
  }

  assert {
    condition     = one([for statement in jsondecode(module.oidc_github.deploy_policy).Statement : statement.Resource if statement.Sid == "NamedResources"]) == ["arn:aws:*:*:123456789012:*${var.name_prefix}-*", "arn:aws:*:*:123456789012:*${var.name_prefix}/*", "arn:aws:s3:::${var.name_prefix}-*"]
    error_message = "The deploy policy reaches named resources only under the environment name_prefix."
  }

  assert {
    condition     = alltrue([for sid in ["TaggedCreate", "TaggedResources"] : length([for statement in jsondecode(module.oidc_github.deploy_policy).Statement : statement if statement.Sid == sid && contains(values(statement.Condition.StringEquals), var.name_prefix)]) == 1])
    error_message = "Resources without a name in their ARN are reached by the NamePrefix tag of the environment."
  }

  assert {
    condition = alltrue([
      for sid in ["DenyRoleWithoutBoundary", "DenyRotationRoleWithoutBoundary", "DenyBoundaryRemoval", "DenyPassRoleOutsidePrefix", "DenyRotationRolePassOutsideCloudFormation", "DenyForeignManagedPolicy", "DenyRotationRoleForeignManagedPolicy", "DenyUsersGroupsAndKeys", "DenyRoleOutsidePrefix", "DenyPolicyVersionOutsidePrefix"] :
      contains([for statement in jsondecode(module.oidc_github.boundary_policy).Statement : statement.Sid if statement.Effect == "Deny"], sid)
    ])
    error_message = "The boundary binds every role the deploy creates, keeps its boundary, passes and trusts only the environment roles, and creates no IAM user, group or key."
  }

  assert {
    condition     = one([for statement in jsondecode(module.oidc_github.boundary_policy).Statement : statement.Condition.StringNotEquals["iam:PermissionsBoundary"] if statement.Sid == "DenyRoleWithoutBoundary"]) == "arn:aws:iam::123456789012:policy/${var.name_prefix}-github-boundary"
    error_message = "The boundary requires itself on every role the deploy creates."
  }

  assert {
    condition = alltrue([
      for statement in jsondecode(module.oidc_github.boundary_policy).Statement :
      try(statement.Resource, statement.NotResource) == "arn:aws:iam::123456789012:role/serverlessrepo-${var.name_prefix}-*"
      if contains(["DenyRoleWithoutBoundary", "DenyRotationRoleWithoutBoundary", "DenyForeignManagedPolicy", "DenyRotationRoleForeignManagedPolicy"], statement.Sid)
    ])
    error_message = "The CloudFormation exemption of the boundary covers only the rotation role of the environment."
  }

  assert {
    condition     = length(var.deploy_policy_arns) == 0
    error_message = "No environment needs an extra deploy policy."
  }
}
