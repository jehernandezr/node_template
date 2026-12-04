# observability module

Single-node OpenObserve on Fargate. It receives logs, metrics and traces over OTLP HTTP straight from the OpenTelemetry SDK of each Fargate task and Lambda function, with no Collector in between (ADR 0046).

## What it creates

- ECS service with one task running OpenObserve (ARM64 by default). Telemetry data goes to a KMS-encrypted S3 bucket; metadata (users, dashboards, alerts) lives in SQLite on KMS-encrypted EFS with backup.
- Secrets Manager secret with the root user, a generated password and `OTLP_HEADERS`, the value of `OTEL_EXPORTER_OTLP_HEADERS` with the percent-encoded `Authorization` header. The password is ephemeral and written through a write-only attribute, so neither it nor the headers reach the Terraform state.
- KMS key with rotation for the secret, the bucket, EFS and the logs.
- Entry through its own internal ALB (default), which admits only `internal_alb_client_cidr_blocks` (the VPC CIDR by default), or through a rule on the listener of an existing ALB.
- ECS Exec on the task, so operators reach the console with SSM port forwarding instead of a public listener.
- Least-privilege execution and task roles, security groups and a log group with KMS.

## Main inputs

| Variable                           | Description                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `cluster_arn`                      | ECS cluster (`ecs-cluster` module).                                                                              |
| `vpc_id`, `vpc_cidr`, `subnet_ids` | Private network.                                                                                                 |
| `create_internal_alb`              | `true` creates an internal ALB. `false` requires `alb_listener_arn`, `alb_security_group_id` and `host_headers`. |
| `internal_alb_certificate_arn`     | If null, the internal ALB serves HTTP on port 80 only inside the VPC.                                            |
| `internal_alb_https`               | HTTPS on the internal ALB when the certificate is only known after apply. Null derives it from the certificate.  |
| `root_user_email`                  | Root user.                                                                                                       |
| `image`                            | Image pinned by version. Check the version before applying.                                                      |
| `data_retention_days`              | Data retention (30 by default).                                                                                  |
| `exec_kms_key_arn`                 | KMS key of the ECS Exec sessions of the cluster.                                                                 |

## Outputs

`otlp_http_endpoint`, `console_url`, `secret_arn`, `otlp_headers_value_from`, `kms_key_arn`, `storage_bucket_name`, `service_name`, `security_group_id`, `alb_dns_name`, `alb_zone_id`, `alb_security_group_id`, `alb_port`, `alb_internal`, `alb_client_cidr_blocks`, `execute_command_enabled`.

## How services connect

Each process exports with the SDK: `OTEL_EXPORTER_OTLP_ENDPOINT` takes `otlp_http_endpoint`, and `OTEL_EXPORTER_OTLP_HEADERS` takes the secret of `otlp_headers_value_from`, through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda. The `service-base` stack sets both for every component, and its roles read the secret with `kms_key_arn`.

```hcl
module "reports" {
  source = "../../modules/service-fargate"
  # ...
  environment_variables = { OTEL_EXPORTER_OTLP_ENDPOINT = module.observability.otlp_http_endpoint }
  secrets               = { OTEL_EXPORTER_OTLP_HEADERS = module.observability.otlp_headers_value_from }
}
```

## Limits

- It is a single node: one task at a time, and a deployment stops the previous one before starting the new one. There are a few minutes without ingestion on each version change; the exporters retry and then drop what they hold. High availability needs OpenObserve cluster mode with NATS and PostgreSQL, out of scope for this module.
- Only OTLP HTTP is exposed. OTLP gRPC requires an HTTPS listener with a gRPC target group.
- The internal ALB does not keep access logs.
