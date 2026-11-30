# Emulator only (coverage.json): Moto answers CreateEmailIdentity and GetConfigurationSet of SES v2 with bodies the
# provider cannot read, and does not implement event destinations or MAIL FROM attributes. The events topic, its key
# and the MAIL FROM and DMARC records are still applied; the outputs keep the names and ARNs the stacks read.

resource "aws_sesv2_configuration_set" "this" {
  for_each = {}
}

resource "aws_sesv2_configuration_set_event_destination" "sns" {
  for_each = {}
}

resource "aws_sesv2_email_identity" "this" {
  count                  = 0
  configuration_set_name = null
}

resource "aws_sesv2_email_identity_mail_from_attributes" "this" {
  count          = 0
  email_identity = var.domain
}

resource "aws_route53_record" "dkim" {
  count   = 0
  name    = var.domain
  records = []
}

data "aws_iam_policy_document" "send" {
  statement {
    sid       = "SendFromDomain"
    actions   = ["ses:SendEmail", "ses:SendRawEmail"]
    resources = ["arn:${data.aws_partition.current.partition}:ses:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:identity/${var.domain}"]
  }
}

output "identity_arn" {
  value = "arn:${data.aws_partition.current.partition}:ses:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:identity/${var.domain}"
}

output "configuration_set_names" {
  value = { for key, set in local.configuration_sets : key => set.name }
}

output "dkim_tokens" {
  value = []
}

output "dns_records" {
  value = [
    { name = local.mail_from_domain, type = "MX", value = local.mx_value },
    { name = local.mail_from_domain, type = "TXT", value = local.spf_value },
    { name = "_dmarc.${var.domain}", type = "TXT", value = local.dmarc_value },
  ]
}
