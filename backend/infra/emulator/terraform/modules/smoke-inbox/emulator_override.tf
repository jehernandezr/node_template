# Emulator only (coverage.json): no emulator delivers received mail to a receipt rule, so the SES v1 receiving
# resources are not applied. The topic, its key, the queue with its subscription and the MX record are still applied,
# and the outputs keep the queue URL and the domain the pipeline reads.

resource "aws_ses_domain_identity" "this" {
  count = 0
}

resource "aws_route53_record" "verification" {
  count   = 0
  records = []
}

resource "aws_ses_receipt_rule_set" "this" {
  count = 0
}

resource "aws_ses_receipt_rule" "to_queue" {
  count = 0
}

resource "aws_ses_active_receipt_rule_set" "this" {
  count = 0
}
