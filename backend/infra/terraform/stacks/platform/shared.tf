# User files and email. They also exist in the local environment (LocalStack).

module "files_bucket" {
  count  = length(var.files_cors_allowed_origins) > 0 ? 1 : 0
  source = "../../modules/files-bucket"

  name_prefix          = var.name_prefix
  cors_allowed_origins = var.files_cors_allowed_origins
  force_destroy        = var.force_destroy_buckets
}

locals {
  ses_zone_id = var.route53_zone_id != null ? var.route53_zone_id : one(data.aws_route53_zone.environment[*].zone_id)
}

module "ses" {
  count  = var.ses_domain == null ? 0 : 1
  source = "../../modules/ses"

  name_prefix        = var.name_prefix
  domain             = var.ses_domain
  route53_zone_id    = local.ses_zone_id
  dmarc_policy       = var.ses_dmarc_policy
  dmarc_report_email = var.ses_dmarc_report_email
}

# Test inbox of the deploy smoke tests, outside prod: every address of smoke-inbox.<ses_domain> lands in an SQS queue
# the suite reads. It needs a zone for its MX record. SES allows one active receipt rule set per account and region,
# and this inbox takes it.
locals {
  smoke_inbox_enabled = var.environment != "prod" && var.ses_domain != null && (var.route53_zone_id != null || var.compute_enabled)
}

module "smoke_inbox" {
  count  = local.smoke_inbox_enabled ? 1 : 0
  source = "../../modules/smoke-inbox"

  name_prefix     = var.name_prefix
  domain          = "smoke-inbox.${var.ses_domain}"
  route53_zone_id = local.ses_zone_id
}
