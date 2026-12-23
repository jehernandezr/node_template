data "aws_caller_identity" "current" {}
data "aws_region" "current" {}
data "aws_partition" "current" {}

locals {
  account_id  = data.aws_caller_identity.current.account_id
  partition   = data.aws_partition.current.partition
  region      = data.aws_region.current.region
  bucket_name = "${var.name_prefix}-partners-${local.region}-${local.account_id}"
  log_group   = "/aws/transfer/${var.name_prefix}-partners"
}

module "kms" {
  source = "../kms-key"

  alias          = "${var.name_prefix}-partners"
  description    = "Encryption of the partner exchange of ${var.name_prefix}"
  log_group_arns = ["arn:${local.partition}:logs:${local.region}:${local.account_id}:log-group:${local.log_group}"]
  tags           = var.tags
}

resource "aws_s3_bucket" "this" {
  bucket        = local.bucket_name
  force_destroy = var.force_destroy

  tags = merge(var.tags, { Name = local.bucket_name })
}

resource "aws_s3_bucket_public_access_block" "this" {
  bucket = aws_s3_bucket.this.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "this" {
  bucket = aws_s3_bucket.this.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_versioning" "this" {
  bucket = aws_s3_bucket.this.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "this" {
  bucket = aws_s3_bucket.this.id

  rule {
    bucket_key_enabled = true

    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = module.kms.arn
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "this" {
  bucket = aws_s3_bucket.this.id

  rule {
    id     = "abort-incomplete-multipart"
    status = "Enabled"

    filter {}

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "expire-noncurrent-versions"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    expiration {
      expired_object_delete_marker = true
    }
  }

  dynamic "rule" {
    for_each = var.partners

    content {
      id     = "expire-processed-${rule.key}"
      status = "Enabled"

      filter {
        prefix = "partners/${rule.key}/processed/"
      }

      expiration {
        days = var.processed_expiration_days
      }
    }
  }

  depends_on = [aws_s3_bucket_versioning.this]
}

resource "aws_s3_bucket_policy" "this" {
  bucket = aws_s3_bucket.this.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource  = [aws_s3_bucket.this.arn, "${aws_s3_bucket.this.arn}/*"]
        Condition = { Bool = { "aws:SecureTransport" = "false" } }
      },
      {
        Sid       = "DenyOldTls"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource  = [aws_s3_bucket.this.arn, "${aws_s3_bucket.this.arn}/*"]
        Condition = { NumericLessThan = { "s3:TlsVersion" = "1.2" } }
      },
    ]
  })

  depends_on = [aws_s3_bucket_public_access_block.this]
}

resource "aws_cloudwatch_log_group" "this" {
  name              = local.log_group
  retention_in_days = var.log_retention_days
  kms_key_id        = module.kms.arn

  tags = var.tags
}

data "aws_iam_policy_document" "transfer_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["transfer.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }
  }
}

resource "aws_iam_role" "logging" {
  name                 = "${var.name_prefix}-partners-logging"
  assume_role_policy   = data.aws_iam_policy_document.transfer_assume.json
  permissions_boundary = var.permissions_boundary

  tags = var.tags
}

data "aws_iam_policy_document" "logging" {
  statement {
    sid       = "WriteSessionLog"
    actions   = ["logs:CreateLogStream", "logs:DescribeLogStreams", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.this.arn}:*"]
  }
}

resource "aws_iam_role_policy" "logging" {
  name   = "session-log"
  role   = aws_iam_role.logging.id
  policy = data.aws_iam_policy_document.logging.json
}

resource "aws_security_group" "this" {
  count = var.vpc == null ? 0 : 1

  name        = "${var.name_prefix}-partners-sftp"
  description = "SFTP from the partners' addresses"
  vpc_id      = var.vpc.vpc_id

  tags = var.tags
}

resource "aws_vpc_security_group_ingress_rule" "sftp" {
  for_each = var.vpc == null ? toset([]) : toset(var.allowed_cidrs)

  security_group_id = aws_security_group.this[0].id
  description       = "SFTP from ${each.value}"
  cidr_ipv4         = each.value
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

resource "aws_transfer_server" "this" {
  protocols                   = ["SFTP"]
  domain                      = "S3"
  identity_provider_type      = "SERVICE_MANAGED"
  endpoint_type               = var.vpc == null ? "PUBLIC" : "VPC"
  security_policy_name        = var.security_policy_name
  logging_role                = aws_iam_role.logging.arn
  structured_log_destinations = ["${aws_cloudwatch_log_group.this.arn}:*"]

  dynamic "endpoint_details" {
    for_each = var.vpc == null ? [] : [var.vpc]

    content {
      vpc_id                 = endpoint_details.value.vpc_id
      subnet_ids             = endpoint_details.value.subnet_ids
      address_allocation_ids = endpoint_details.value.allocation_ids
      security_group_ids     = [aws_security_group.this[0].id]
    }
  }

  tags = merge(var.tags, { Name = "${var.name_prefix}-partners" })

  lifecycle {
    precondition {
      condition     = var.vpc != null || length(var.allowed_cidrs) == 0
      error_message = "allowed_cidrs needs the VPC endpoint: the public endpoint has no security group to enforce it."
    }

    precondition {
      condition     = var.vpc == null || length(var.vpc.subnet_ids) == length(var.vpc.allocation_ids)
      error_message = "Every subnet of the VPC endpoint needs its own Elastic IP allocation."
    }
  }
}

data "aws_iam_policy_document" "partner" {
  for_each = var.partners

  statement {
    sid       = "ListOwnFolder"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.this.arn]

    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["partners/${each.key}/", "partners/${each.key}/*"]
    }
  }

  statement {
    sid       = "OwnFiles"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:GetObjectVersion"]
    resources = ["${aws_s3_bucket.this.arn}/partners/${each.key}/*"]
  }

  statement {
    sid       = "UseKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = [module.kms.arn]
  }
}

resource "aws_iam_role" "partner" {
  for_each = var.partners

  name                 = "${var.name_prefix}-partner-${each.key}"
  assume_role_policy   = data.aws_iam_policy_document.transfer_assume.json
  permissions_boundary = var.permissions_boundary

  tags = var.tags
}

resource "aws_iam_role_policy" "partner" {
  for_each = var.partners

  name   = "own-folder"
  role   = aws_iam_role.partner[each.key].id
  policy = data.aws_iam_policy_document.partner[each.key].json
}

resource "aws_transfer_user" "partner" {
  for_each = var.partners

  server_id           = aws_transfer_server.this.id
  user_name           = each.key
  role                = aws_iam_role.partner[each.key].arn
  home_directory_type = "LOGICAL"

  home_directory_mappings {
    entry  = "/"
    target = "/${aws_s3_bucket.this.id}/partners/${each.key}"
  }

  tags = var.tags
}

resource "aws_transfer_ssh_key" "partner" {
  for_each = {
    for entry in flatten([
      for name, partner in var.partners : [
        for index, key in partner.ssh_public_keys : { id = "${name}-${index}", user = name, key = key }
      ]
    ]) : entry.id => entry
  }

  server_id = aws_transfer_server.this.id
  user_name = aws_transfer_user.partner[each.value.user].user_name
  body      = each.value.key
}

data "aws_iam_policy_document" "service" {
  statement {
    sid       = "PartnerFiles"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.this.arn}/partners/*"]
  }

  statement {
    sid       = "ListPartners"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.this.arn]
  }

  statement {
    sid       = "UseKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey", "kms:DescribeKey"]
    resources = [module.kms.arn]
  }
}
