# GitHub Actions access to AWS without long-lived keys: the job presents its OIDC token and assumes
# a role. Each role trusts one GitHub repository, one GitHub environment (or pull requests) and one workflow file,
# through the subject claim that the repository's OIDC customization builds from repo, context and job_workflow_ref.
# Every role carries a permission boundary that denies changing the trust or the boundary of the pipeline roles, and
# the policies of the plan roles. The
# ECR repositories and the artifacts bucket belong to the caller, which passes their ARNs.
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

  subjects = {
    deploy  = "repo:${var.github_repository}:environment:${var.github_environment}:job_workflow_ref:${local.workflow_ref.deploy}@${local.main_ref}"
    plan    = "repo:${var.github_repository}:environment:${var.github_environment}-plan:job_workflow_ref:${local.workflow_ref.deploy}@${local.main_ref}"
    pr_plan = "repo:${var.github_repository}:pull_request:job_workflow_ref:${local.workflow_ref.pr_plan}@*"
    publish = "repo:${var.github_repository}:environment:${var.github_environment}:job_workflow_ref:${local.workflow_ref.publish}@*"
    web     = "repo:${var.github_repository}:environment:${var.github_environment}:job_workflow_ref:${local.workflow_ref.web}@*"
  }

  trust_policies = {
    for key, subject in local.subjects : key => jsonencode({
      Version = "2012-10-17"
      Statement = [{
        Effect    = "Allow"
        Action    = "sts:AssumeRoleWithWebIdentity"
        Principal = { Federated = local.provider_arn }
        Condition = merge(
          { StringEquals = merge({ "${local.provider_host}:aud" = "sts.amazonaws.com" }, strcontains(subject, "*") ? {} : { "${local.provider_host}:sub" = subject }) },
          strcontains(subject, "*") ? { StringLike = { "${local.provider_host}:sub" = subject } } : {},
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
  description = "Boundary of the GitHub pipeline roles: they cannot change their own trust, this boundary or the plan role policies."
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "WithinIdentityPolicies"
        Effect   = "Allow"
        Action   = "*"
        Resource = "*"
      },
      {
        Sid    = "DenyOwnTrustAndBoundary"
        Effect = "Deny"
        Action = [
          "iam:UpdateAssumeRolePolicy",
          "iam:PutRolePermissionsBoundary",
          "iam:DeleteRolePermissionsBoundary",
          "iam:DeleteRole",
        ]
        Resource = "arn:${local.partition}:iam::${local.account_id}:role/${local.role_name_pattern}"
      },
      {
        Sid      = "DenyPlanRolePolicyChange"
        Effect   = "Deny"
        Action   = ["iam:PutRolePolicy", "iam:DeleteRolePolicy", "iam:AttachRolePolicy", "iam:DetachRolePolicy"]
        Resource = [for role in ["plan", "pr-plan"] : "arn:${local.partition}:iam::${local.account_id}:role/${var.name_prefix}-github-${role}"]
      },
      {
        Sid    = "DenyBoundaryChange"
        Effect = "Deny"
        Action = [
          "iam:CreatePolicyVersion",
          "iam:DeletePolicy",
          "iam:DeletePolicyVersion",
          "iam:SetDefaultPolicyVersion",
        ]
        Resource = local.boundary_arn
      },
    ]
  })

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

  ecr_push_actions = [
    "ecr:DescribeRepositories",
    "ecr:DescribeImages",
    "ecr:BatchCheckLayerAvailability",
    "ecr:InitiateLayerUpload",
    "ecr:UploadLayerPart",
    "ecr:CompleteLayerUpload",
    "ecr:PutImage",
    "ecr:BatchGetImage",
    "ecr:GetDownloadUrlForLayer",
  ]

  state_key_statement = {
    Sid      = "StateKey"
    Effect   = "Allow"
    Action   = ["kms:Decrypt", "kms:GenerateDataKey"]
    Resource = "arn:${local.partition}:kms:${local.region}:${local.account_id}:key/*"
    Condition = {
      StringEquals = { "kms:ViaService" = "s3.${local.region}.amazonaws.com" }
      StringLike   = { "kms:EncryptionContext:aws:s3:arn" = [local.state_bucket_arn, "${local.state_bucket_arn}/*"] }
    }
  }

  deploy_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "StateBucketList"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = local.state_bucket_arn
      },
      {
        Sid      = "StateObjects"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = "${local.state_bucket_arn}/*"
      },
      local.state_key_statement,
      {
        Sid      = "EcrLogin"
        Effect   = "Allow"
        Action   = ["ecr:GetAuthorizationToken"]
        Resource = "*"
      },
      {
        Sid      = "EcrPush"
        Effect   = "Allow"
        Action   = local.ecr_push_actions
        Resource = var.ecr_repository_arns
      },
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

resource "aws_iam_role_policy" "deploy" {
  name   = "state-and-artifacts"
  role   = aws_iam_role.deploy.id
  policy = local.deploy_policy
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
