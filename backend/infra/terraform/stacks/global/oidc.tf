# GitHub Actions access to the account through OIDC, without long-lived keys (ADR 0043): the deploy role, the
# read-only plan role of the preview and, in dev, the read-only role of pull request plans.

module "oidc_github" {
  source = "../../modules/oidc-github"

  name_prefix             = var.name_prefix
  github_repository       = var.github_repository
  github_environment      = var.environment
  create_provider         = var.oidc_existing_provider_arn == null
  existing_provider_arn   = var.oidc_existing_provider_arn
  state_bucket            = var.state_bucket
  deploy_policy_arns      = var.deploy_policy_arns
  promotion_source_prefix = var.environment == "dev" ? null : "${local.project_prefix}-dev"
  artifacts_bucket_arn    = local.artifacts_bucket_arn
  artifacts_kms_key_arn   = module.artifacts_kms.arn
  ecr_repository_arns     = [for repository in aws_ecr_repository.service : repository.arn]

  create_pr_plan_role       = var.environment == "dev"
  pr_plan_denied_state_keys = concat(["${var.region}/edge/terraform.tfstate"], [for service in var.realtime_services : "${var.region}/services/${service}/terraform.tfstate"])
  tags                      = local.common_tags
}
