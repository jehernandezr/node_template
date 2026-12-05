# Test inbox of the deploy smoke tests outside prod: SES receives every address of the domain and publishes each email,
# with its raw content in UTF-8, to an encrypted SNS topic, and the queue subscribed to it holds the email until the
# suite reads it. SES sends to the domain even from the sandbox, because the domain is a verified identity.
# SES allows one active receipt rule set per account and region, so this module owns that slot in its account: an
# environment shares its account with no other (ADR 0043).

data "aws_caller_identity" "current" {}

data "aws_partition" "current" {}

data "aws_region" "current" {}

locals {
  name           = "${var.name_prefix}-smoke-inbox"
  rule_name      = "to-queue"
  account_id     = data.aws_caller_identity.current.account_id
  ses_arn_prefix = "arn:${data.aws_partition.current.partition}:ses:${data.aws_region.current.region}:${local.account_id}"
}

module "kms" {
  source = "../kms-key"

  alias       = local.name
  description = "Encryption of the deploy smoke test inbox of ${var.name_prefix}"
  service_principals = [
    { sid = "AllowSesUse", services = ["ses.amazonaws.com"] },
    { sid = "AllowSnsUse", services = ["sns.amazonaws.com"] },
  ]
}

resource "aws_ses_domain_identity" "this" {
  domain = var.domain
}

resource "aws_route53_record" "verification" {
  zone_id = var.route53_zone_id
  name    = "_amazonses.${var.domain}"
  type    = "TXT"
  ttl     = 600
  records = [aws_ses_domain_identity.this.verification_token]
}

resource "aws_route53_record" "mx" {
  zone_id = var.route53_zone_id
  name    = var.domain
  type    = "MX"
  ttl     = 600
  records = ["10 inbound-smtp.${data.aws_region.current.region}.amazonaws.com"]
}

resource "aws_sns_topic" "this" {
  name              = local.name
  kms_master_key_id = module.kms.arn
}

resource "aws_sns_topic_policy" "this" {
  arn = aws_sns_topic.this.arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AllowSesReceiptRule"
      Effect    = "Allow"
      Principal = { Service = "ses.amazonaws.com" }
      Action    = "sns:Publish"
      Resource  = aws_sns_topic.this.arn
      Condition = {
        StringEquals = {
          "aws:SourceAccount" = local.account_id
          "aws:SourceArn"     = "${local.ses_arn_prefix}:receipt-rule-set/${local.name}:receipt-rule/${local.rule_name}"
        }
      }
    }]
  })
}

resource "aws_sqs_queue" "this" {
  name                      = local.name
  kms_master_key_id         = module.kms.arn
  message_retention_seconds = var.message_retention_seconds
}

resource "aws_sqs_queue_policy" "this" {
  queue_url = aws_sqs_queue.this.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AllowInboxTopic"
      Effect    = "Allow"
      Principal = { Service = "sns.amazonaws.com" }
      Action    = "sqs:SendMessage"
      Resource  = aws_sqs_queue.this.arn
      Condition = { ArnEquals = { "aws:SourceArn" = aws_sns_topic.this.arn } }
    }]
  })
}

resource "aws_sns_topic_subscription" "queue" {
  topic_arn = aws_sns_topic.this.arn
  protocol  = "sqs"
  endpoint  = aws_sqs_queue.this.arn
}

resource "aws_ses_receipt_rule_set" "this" {
  rule_set_name = local.name
}

resource "aws_ses_receipt_rule" "to_queue" {
  name          = local.rule_name
  rule_set_name = local.name
  recipients    = [var.domain]
  enabled       = true
  scan_enabled  = true
  tls_policy    = "Require"

  sns_action {
    position  = 1
    topic_arn = aws_sns_topic.this.arn
    encoding  = "UTF-8"
  }

  depends_on = [aws_ses_receipt_rule_set.this, aws_sns_topic_policy.this]
}

resource "aws_ses_active_receipt_rule_set" "this" {
  rule_set_name = local.name

  depends_on = [aws_ses_receipt_rule.to_queue]
}
