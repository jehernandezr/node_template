# GitHub Actions access to AWS without long-lived keys: the job presents its OIDC token and assumes
# a role. Each role trusts one GitHub repository, one GitHub environment (or pull requests) and one workflow file,
# through the subject claim that the repository's OIDC customization builds from repo, context and job_workflow_ref.
# Every role carries a permission boundary that denies changing the trust, the boundary or the policies of the pipeline
# roles, and creating a role without that same boundary. The deploy policy and the boundary are the JSON templates in
# policies/. The ECR repositories and the artifacts bucket belong to the caller, which passes their ARNs.
data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}
data "aws_region" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  partition  = data.aws_partition.current.partition
  region     = data.aws_region.current.region

  provider_host = "token.actions.githubusercontent.com"
  provider_arn  = var.create_provider ? aws_iam_openid_connect_provider.github[0].arn : var.existing_provider_arn

  workflow_ref = { for key, file in var.workflows : key => "${var.github_repository}/.github/workflows/${file}" }
  main_ref     = "refs/heads/${var.main_branch}"

  environment_subject = "repo:${var.github_repository}:environment:${var.github_environment}"
  subjects = {
    deploy  = ["${local.environment_subject}:job_workflow_ref:${local.workflow_ref.deploy}@${local.main_ref}"]
    plan    = ["repo:${var.github_repository}:environment:${var.github_environment}-plan:job_workflow_ref:${local.workflow_ref.deploy}@${local.main_ref}"]
    pr_plan = ["repo:${var.github_repository}:pull_request:job_workflow_ref:${local.workflow_ref.pr_plan}@*"]
    publish = [for ref in [local.main_ref, var.mobile_release_tags] : "${local.environment_subject}:job_workflow_ref:${local.workflow_ref.publish}@${ref}"]
    web     = ["${local.environment_subject}:job_workflow_ref:${local.workflow_ref.web}@${local.main_ref}"]
  }

  trust_policies = {
    for key, subjects in local.subjects : key => jsonencode({
      Version = "2012-10-17"
      Statement = [{
        Effect    = "Allow"
        Action    = "sts:AssumeRoleWithWebIdentity"
        Principal = { Federated = local.provider_arn }
        Condition = merge(
          { StringEquals = merge({ "${local.provider_host}:aud" = "sts.amazonaws.com" }, anytrue([for subject in subjects : strcontains(subject, "*")]) ? {} : { "${local.provider_host}:sub" = one(subjects) }) },
          anytrue([for subject in subjects : strcontains(subject, "*")]) ? { StringLike = { "${local.provider_host}:sub" = subjects } } : {},
        )
      }]
    })
  }

  role_name_pattern = "${var.name_prefix}-github-*"
  boundary_name     = "${var.name_prefix}-github-boundary"
  boundary_arn      = "arn:${local.partition}:iam::${local.account_id}:policy/${local.boundary_name}"

  web_bucket = "${var.name_prefix}-web-${local.account_id}"
}

resource "aws_iam_openid_connect_provider" "github" {
  count = var.create_provider ? 1 : 0

  url            = "https://${local.provider_host}"
  client_id_list = ["sts.amazonaws.com"]

  tags = var.tags
}

# --- Permission boundary of every pipeline role -----------------------------------------

resource "aws_iam_policy" "boundary" {
  name        = local.boundary_name
  description = "Boundary of the GitHub pipeline roles and of every role they create (ADR 0043)."
  policy      = local.boundary_policy

  tags = var.tags
}

# --- Deploy role: builds and promotes the artifacts, plans and applies the stacks -----------

resource "aws_iam_role" "deploy" {
  name                 = "${var.name_prefix}-github-deploy"
  description          = "Terraform deploy from GitHub Actions (${var.github_environment})"
  assume_role_policy   = local.trust_policies.deploy
  permissions_boundary = local.boundary_arn
  max_session_duration = 3600

  tags = var.tags

  depends_on = [aws_iam_policy.boundary]
}

locals {
  state_bucket_arn = "arn:${local.partition}:s3:::${var.state_bucket}"

  policy_values = {
    partition                    = local.partition
    region                       = local.region
    account_id                   = local.account_id
    name_prefix                  = var.name_prefix
    boundary_arn                 = local.boundary_arn
    state_bucket_arn             = local.state_bucket_arn
    ecr_repository_arns          = var.ecr_repository_arns
    artifacts_bucket_arn         = var.artifacts_bucket_arn
    artifacts_kms_key_arn        = var.artifacts_kms_key_arn
    promotion_source_prefix      = coalesce(var.promotion_source_prefix, var.name_prefix)
    rotation_application_account = "297356786788"
    attachable_policy_arns = concat(
      ["arn:${local.partition}:iam::${local.account_id}:policy/${var.name_prefix}-*"],
      [for name in local.attachable_aws_policies : "arn:${local.partition}:iam::aws:policy/${name}"],
    )
  }

  attachable_aws_policies = [
    "AmazonECSInfrastructureRolePolicyForVpcLattice",
    "service-role/AWSLambdaVPCAccessExecutionRole",
    "service-role/AmazonECSTaskExecutionRolePolicy",
  ]

  boundary_policy        = jsonencode(jsondecode(templatefile("${path.module}/policies/boundary.json.tftpl", local.policy_values)))
  deploy_pipeline_policy = jsonencode(jsondecode(templatefile("${path.module}/policies/deploy-pipeline.json.tftpl", local.policy_values)))
  deploy_stacks_policy   = jsonencode(jsondecode(templatefile("${path.module}/policies/deploy-stacks.json.tftpl", local.policy_values)))

  state_key_statement = one([for statement in jsondecode(local.deploy_pipeline_policy).Statement : statement if statement.Sid == "StateKey"])
}

resource "aws_iam_role_policy" "deploy" {
  name   = "state-and-artifacts"
  role   = aws_iam_role.deploy.id
  policy = local.deploy_pipeline_policy
}

resource "aws_iam_policy" "deploy" {
  name        = "${var.name_prefix}-github-deploy"
  description = "What the deploy role needs to apply and destroy the stacks of ${var.name_prefix} (ADR 0043)."
  policy      = local.deploy_stacks_policy

  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "deploy_stacks" {
  role       = aws_iam_role.deploy.name
  policy_arn = aws_iam_policy.deploy.arn
}

resource "aws_iam_role_policy_attachment" "deploy" {
  for_each = toset(var.deploy_policy_arns)

  role       = aws_iam_role.deploy.name
  policy_arn = each.value
}

# --- Plan roles: read-only plans for the preview and for pull requests --------------------

# The plans run with -lock=false, so these roles read the states and never write the lock file. The edge stack and the
# service stack of a service with real time read the X-Origin-Verify secret while they plan, which ReadOnlyAccess does
# not allow: the preview plan role may read that secret, and the pull request plan role, which never plans them, may not.
locals {
  read_only_policy_arn = "arn:${local.partition}:iam::aws:policy/ReadOnlyAccess"

  plan_statements = [
    {
      Sid      = "StateBucketList"
      Effect   = "Allow"
      Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
      Resource = local.state_bucket_arn
    },
    {
      Sid      = "StateObjectsRead"
      Effect   = "Allow"
      Action   = ["s3:GetObject"]
      Resource = "${local.state_bucket_arn}/*"
    },
    {
      Sid       = "StateKeyDecrypt"
      Effect    = "Allow"
      Action    = ["kms:Decrypt"]
      Resource  = local.state_key_statement.Resource
      Condition = local.state_key_statement.Condition
    },
  ]

  origin_verify_secret_arn = "arn:${local.partition}:secretsmanager:${local.region}:${local.account_id}:secret:${var.name_prefix}-*/origin-verify-*"

  origin_verify_statements = [
    {
      Sid      = "OriginVerifySecretRead"
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = local.origin_verify_secret_arn
    },
    {
      Sid      = "OriginVerifySecretKey"
      Effect   = "Allow"
      Action   = ["kms:Decrypt"]
      Resource = "arn:${local.partition}:kms:${local.region}:${local.account_id}:key/*"
      Condition = {
        StringEquals = { "kms:ViaService" = "secretsmanager.${local.region}.amazonaws.com" }
        StringLike   = { "kms:EncryptionContext:SecretARN" = local.origin_verify_secret_arn }
      }
    },
  ]

  pr_plan_denied_states = length(var.pr_plan_denied_state_keys) == 0 ? [] : [{
    Sid      = "DenyStatesWithOriginSecrets"
    Effect   = "Deny"
    Action   = ["s3:GetObject", "s3:GetObjectVersion"]
    Resource = [for key in var.pr_plan_denied_state_keys : "${local.state_bucket_arn}/${key}"]
  }]

  plan_roles = merge(
    { plan = { description = "Read-only preview plans from GitHub Actions (${var.github_environment}-plan)", statements = concat(local.plan_statements, local.origin_verify_statements) } },
    var.create_pr_plan_role ? { pr_plan = { description = "Read-only pull request plans from GitHub Actions", statements = concat(local.plan_statements, local.pr_plan_denied_states) } } : {},
  )
}

resource "aws_iam_role" "plan" {
  for_each = local.plan_roles

  name                 = "${var.name_prefix}-github-${replace(each.key, "_", "-")}"
  description          = each.value.description
  assume_role_policy   = local.trust_policies[each.key]
  permissions_boundary = local.boundary_arn
  max_session_duration = 3600

  tags = var.tags

  depends_on = [aws_iam_policy.boundary]
}

resource "aws_iam_role_policy" "plan" {
  for_each = local.plan_roles

  name   = "state-read"
  role   = aws_iam_role.plan[each.key].id
  policy = jsonencode({ Version = "2012-10-17", Statement = each.value.statements })
}

resource "aws_iam_role_policy_attachment" "plan" {
  for_each = local.plan_roles

  role       = aws_iam_role.plan[each.key].name
  policy_arn = local.read_only_policy_arn
}

# --- Publish role: mobile builds -----------------------------------------------------------

resource "aws_iam_role" "publish" {
  name                 = "${var.name_prefix}-github-publish"
  description          = "Mobile build publishing from GitHub Actions (${var.github_environment})"
  assume_role_policy   = local.trust_policies.publish
  permissions_boundary = local.boundary_arn
  max_session_duration = 3600

  tags = var.tags

  depends_on = [aws_iam_policy.boundary]
}

locals {
  publish_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "ArtifactsList"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = var.artifacts_bucket_arn
      },
      {
        Sid      = "ArtifactsWrite"
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:GetObject", "s3:GetObjectVersion"]
        Resource = "${var.artifacts_bucket_arn}/*"
      },
      {
        Sid      = "ArtifactsKey"
        Effect   = "Allow"
        Action   = ["kms:Decrypt", "kms:GenerateDataKey"]
        Resource = var.artifacts_kms_key_arn
      },
    ]
  })
}

resource "aws_iam_role_policy" "publish" {
  name   = "artifacts"
  role   = aws_iam_role.publish.id
  policy = local.publish_policy
}

# --- Web role: syncs the Flutter build and invalidates CloudFront ----------------------

resource "aws_iam_role" "web" {
  name                 = "${var.name_prefix}-github-web"
  description          = "Web publishing from GitHub Actions (${var.github_environment})"
  assume_role_policy   = local.trust_policies.web
  permissions_boundary = local.boundary_arn
  max_session_duration = 3600

  tags = var.tags

  depends_on = [aws_iam_policy.boundary]
}

# The web bucket is encrypted with its CMK, which lives in the edge stack: access is allowed by
# the S3 service and by the bucket encryption context, without knowing the key ARN.
locals {
  web_bucket_arn = "arn:${local.partition}:s3:::${local.web_bucket}"

  web_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "WebBucketList"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = local.web_bucket_arn
      },
      {
        Sid      = "WebObjects"
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:DeleteObject", "s3:GetObject", "s3:GetObjectTagging", "s3:PutObjectTagging"]
        Resource = "${local.web_bucket_arn}/*"
      },
      {
        Sid      = "WebBucketKey"
        Effect   = "Allow"
        Action   = ["kms:GenerateDataKey", "kms:Decrypt", "kms:DescribeKey"]
        Resource = "arn:${local.partition}:kms:${local.region}:${local.account_id}:key/*"
        Condition = {
          StringEquals = { "kms:ViaService" = "s3.${local.region}.amazonaws.com" }
          StringLike   = { "kms:EncryptionContext:aws:s3:arn" = [local.web_bucket_arn, "${local.web_bucket_arn}/*"] }
        }
      },
      {
        Sid      = "FindDistribution"
        Effect   = "Allow"
        Action   = ["cloudfront:ListDistributions"]
        Resource = "*"
      },
      {
        Sid      = "Invalidate"
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]
        Resource = "arn:${local.partition}:cloudfront::${local.account_id}:distribution/*"
      },
    ]
  })
}

resource "aws_iam_role_policy" "web" {
  name   = "web-bucket-and-invalidation"
  role   = aws_iam_role.web.id
  policy = local.web_policy
}
