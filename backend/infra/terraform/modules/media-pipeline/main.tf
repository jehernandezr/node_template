data "aws_caller_identity" "current" {}
data "aws_region" "current" {}
data "aws_partition" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = data.aws_region.current.region
  partition  = data.aws_partition.current.partition
  bucket     = "${var.name_prefix}-media-${local.region}-${local.account_id}"
  ivs_arn    = "arn:${local.partition}:ivs:${local.region}:${local.account_id}"
}

resource "aws_s3_bucket" "this" {
  bucket        = local.bucket
  force_destroy = var.force_destroy

  tags = merge(var.tags, { Name = local.bucket })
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

# CloudFront reads videos/ through origin access control, which needs no key policy with SSE-S3; paid video is
# protected by the content keys.
# trivy:ignore:AVD-AWS-0132
resource "aws_s3_bucket_server_side_encryption_configuration" "this" {
  bucket = aws_s3_bucket.this.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "this" {
  bucket = aws_s3_bucket.this.id

  rule {
    id     = "expire-uploads"
    status = "Enabled"

    filter {
      prefix = "uploads/"
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }

    expiration {
      days = var.upload_retention_days
    }
  }

  rule {
    id     = "tier-videos"
    status = "Enabled"

    filter {
      prefix = "videos/"
    }

    transition {
      days          = 30
      storage_class = "INTELLIGENT_TIERING"
    }
  }
}

data "aws_iam_policy_document" "bucket" {
  statement {
    sid       = "DenyInsecureTransport"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [aws_s3_bucket.this.arn, "${aws_s3_bucket.this.arn}/*"]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }

  dynamic "statement" {
    for_each = var.cloudfront_distribution_arn == null ? [] : [var.cloudfront_distribution_arn]

    content {
      sid       = "CloudFrontReadsVideos"
      actions   = ["s3:GetObject"]
      resources = ["${aws_s3_bucket.this.arn}/videos/*"]

      principals {
        type        = "Service"
        identifiers = ["cloudfront.amazonaws.com"]
      }

      condition {
        test     = "StringEquals"
        variable = "AWS:SourceArn"
        values   = [statement.value]
      }
    }
  }
}

resource "aws_s3_bucket_policy" "this" {
  bucket = aws_s3_bucket.this.id
  policy = data.aws_iam_policy_document.bucket.json

  depends_on = [aws_s3_bucket_public_access_block.this]
}

resource "aws_media_convert_queue" "this" {
  name         = "${var.name_prefix}-transcode"
  pricing_plan = "ON_DEMAND"
  status       = "ACTIVE"

  tags = var.tags
}

data "aws_iam_policy_document" "mediaconvert_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["mediaconvert.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }
  }
}

resource "aws_iam_role" "mediaconvert" {
  name                 = "${var.name_prefix}-mediaconvert"
  assume_role_policy   = data.aws_iam_policy_document.mediaconvert_trust.json
  permissions_boundary = var.permissions_boundary

  tags = var.tags
}

data "aws_iam_policy_document" "mediaconvert" {
  statement {
    sid       = "ReadUploads"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.this.arn}/uploads/*"]
  }

  statement {
    sid       = "WriteVideos"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.this.arn}/videos/*"]
  }
}

resource "aws_iam_role_policy" "mediaconvert" {
  name   = "media-bucket"
  role   = aws_iam_role.mediaconvert.id
  policy = data.aws_iam_policy_document.mediaconvert.json
}

data "aws_iam_policy_document" "service" {
  statement {
    sid       = "Uploads"
    actions   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.this.arn}/uploads/*"]
  }

  statement {
    sid       = "ReadVideos"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${aws_s3_bucket.this.arn}/videos/*"]
  }

  statement {
    sid       = "SubmitJobs"
    actions   = ["mediaconvert:CreateJob"]
    resources = [aws_media_convert_queue.this.arn]
  }

  statement {
    sid       = "ReadJobs"
    actions   = ["mediaconvert:GetJob"]
    resources = ["arn:${local.partition}:mediaconvert:${local.region}:${local.account_id}:jobs/*"]
  }

  statement {
    sid       = "PassTheRole"
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.mediaconvert.arn]

    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["mediaconvert.amazonaws.com"]
    }
  }

  statement {
    sid = "LiveChannels"
    actions = [
      "ivs:CreateChannel",
      "ivs:GetChannel",
      "ivs:DeleteChannel",
      "ivs:GetStream",
      "ivs:StopStream",
      "ivs:TagResource",
      "ivs:ListStreamKeys",
      "ivs:GetStreamKey",
      "ivs:CreateStreamKey",
      "ivs:DeleteStreamKey",
    ]
    resources = ["${local.ivs_arn}:channel/*", "${local.ivs_arn}:stream-key/*"]
  }
}
