# service-lambda module

An arm64 Lambda: a consumer of an SQS queue with partial batch responses, or an API behind API Gateway HTTP (`queue_arn = null`, routes with the `api-routes` module). Its role, log group and security group come from `component-base`, so they exist before the function.

## What it creates

- arm64 Lambda function with a local or S3 package, JSON logging, `NODE_ENV=production`, KMS-encrypted environment variables and X-Ray enabled.
- SQS event source mapping with `ReportBatchItemFailures`: only the failed messages go back to the queue and, after the retries run out, go to their DLQ (defined in `messaging`). Supports `maximum_concurrency`, batching window and filters.
- Optional reserved concurrency (`reserved_concurrent_executions`).
- Dead-letter queue for asynchronous invocations (`dead_letter_config`), KMS-encrypted, with an alarm.
- OpenTelemetry resource: `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES`. The SDK in the bundle exports OTLP/HTTP straight to OpenObserve and flushes before each invocation returns, with no layer (ADR 0046): the endpoint comes in `environment_variables` and the headers in `SECRETS_MAP`, both from `service-base`.
- A `runtime` policy on the given role with what only this runtime uses: sending to the async DLQ and, with `queue_arn`, consuming the queue and decrypting it. It is attached before the function and the event source mapping.
- An errors alarm.
- Optional: execution in the VPC with the `component-base` security group (`vpc_enabled`, `security_group_id`). Access to RDS Proxy, replicas, Valkey and OpenObserve comes with `additional_security_group_ids` (clients security group of the data stack).

## Main inputs

| Variable                                                                                  | Description                                                                                  |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `name_prefix`, `function_name`, `environment`                                             | Names and environment.                                                                       |
| `role_arn`, `role_name`, `log_group_name`, `kms_key_arn`                                  | Role, log group and key from `component-base`.                                               |
| `handler`, `runtime`                                                                      | Handler and runtime (`nodejs24.x`, the major version in `.nvmrc`; any other fails the plan). |
| `filename` or `s3_bucket` with `s3_key`, `source_code_hash`                               | Package.                                                                                     |
| `queue_arn`, `queue_kms_key_arn`                                                          | Queue from `messaging` and its KMS key.                                                      |
| `batch_size`, `maximum_batching_window_seconds`, `maximum_concurrency`, `filter_patterns` | Consumption.                                                                                 |
| `reserved_concurrent_executions`                                                          | Protects the database from spikes.                                                           |
| `vpc_enabled`, `security_group_id`, `subnet_ids`                                          | Execution in the VPC.                                                                        |

## Outputs

`function_name`, `invoke_arn`, `function_arn`, `async_dlq_arn`, `event_source_mapping_uuid`, `event_source_queue_arn`, `event_source_batch_size`, `handler`, `environment_names`, `secret_names`, `alarm_names`.

## Notes

- The visibility timeout of the source queue must be at least six times `timeout`; the messaging topology declares it.
- The handler (`lambda.ts`) must return `batchItemFailures` with the identifiers of the failed messages.
- `kms_key_arn` encrypts the environment variables and the async DLQ; its policy must allow SQS and the role must be allowed to use it (`component-base` grants it). The service stacks pass the environment's compute CMK (`compute_logs_kms_key_arn` from `platform`).
