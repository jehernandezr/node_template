# Emulator only (coverage.json): Moto answers GetConfigurationSet with a body the provider cannot read and does not
# implement event destinations or MAIL FROM attributes. The identity, its DNS records and the events topic are still
# applied; the outputs keep the configuration set names.

resource "aws_sesv2_configuration_set" "this" {
  for_each = {}
}

resource "aws_sesv2_configuration_set_event_destination" "sns" {
  for_each = {}
}

resource "aws_sesv2_email_identity" "this" {
  configuration_set_name = null
}

resource "aws_sesv2_email_identity_mail_from_attributes" "this" {
  count = 0
}

output "configuration_set_names" {
  value = { for key, set in local.configuration_sets : key => set.name }
}
