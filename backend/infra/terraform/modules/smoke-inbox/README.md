# smoke-inbox module

Test inbox of the deploy smoke tests: SES receives every address of a domain and hands each email to an SQS queue
that the suite reads ([ADR 0043](../../../../../docs/adr/0043-deploy-migrations-and-rollback.md)). The platform stack
creates it outside prod only.

## What it creates

- SES domain identity of the domain, with its `_amazonses` verification TXT record and an MX record to the SES inbound
  endpoint of the region, in the given Route 53 zone.
- Receipt rule set with one rule for the domain (TLS required, spam and virus scan on) that publishes each email, raw
  content in UTF-8, to an SNS topic, and makes that rule set the active one.
- SNS topic and SQS queue subscribed to it, both encrypted with a KMS key of the module. Only SES receipt rules of this
  rule set publish to the topic, and only the topic sends to the queue.

## Main inputs

| Variable                    | Description                                    |
| --------------------------- | ---------------------------------------------- |
| `name_prefix`, `domain`     | Prefix and receiving domain.                   |
| `route53_zone_id`           | Zone where the verification and MX records go. |
| `message_retention_seconds` | How long the queue keeps an email (1 hour).    |

## Outputs

`domain`, `queue_url`, `queue_arn`.

## Notes

- SES allows one active receipt rule set per account and region. The module takes that slot, so the account must hold
  no other active rule set; each environment has its own account.
- SES sends to the domain from the sandbox too, because the domain is a verified identity.
- Use the domain only for the smoke tests: every address of it lands in the queue.
