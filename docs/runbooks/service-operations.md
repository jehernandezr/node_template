# Operating the services

The five services in the template (identity, tasks, notifications, reports and billing) share the `@platform/service` runtime, so they are operated the same way. This runbook says what to check and what to do in each case.

## Processes

Each service has three entry points, built in `backend/dist/<service>`:

| Entry point   | What it runs                                                                  | Local command                   |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------- |
| `main.mjs`    | The public and internal APIs                                                  | `pnpm nx run <service>:serve`   |
| `worker.mjs`  | The SQS consumers, the outbox relay, saga recovery and the jobs               | `pnpm nx run <service>:worker`  |
| `migrate.mjs` | The service's catalog and per-shard migrations (`catalog`, `shards` or `all`) | `pnpm nx run <service>:migrate` |

Each service has its own catalog database, `<service>_catalog`, with its shard directory, shard map and catalog tables; identity's also holds the global indexes ([ADR 0042](../adr/0042-region-and-catalog-model.md)). A service never reads another service's catalog: to know where a tenant lives it reads its own directory, which identity fills with `<service>.tenant-directory.place.v1`.

In AWS, migrations run as a task before deploying the new version; a failing migration stops the deployment. Between the catalog and the shards, the task registers each shard of `MIGRATE_SHARD_INSTANCES` in the catalog directory (`shard_instances`); it only inserts, so a shard that names another instance keeps it and the task logs a warning. Without the variable, as in `backend/.env`, it registers nothing and migrates the shards the directory already lists.

The identity seed (`pnpm nx run identity:seed`) creates the region's fixed tenants and registers them in the directory of tasks, notifications, reports and billing, so it runs after those are deployed. It is idempotent: if it fails because a service does not respond, run it again once it responds. A tenant that existed before the services placed tenants is registered by calling `<service>.tenant-directory.place.v1` with its region and its shard groups.

## Health

- `GET /health/live`: the process responds. If it fails, the orchestrator restarts the task.
- `GET /health/ready`: the service's catalog and every shard respond. A task that is not ready leaves the load balancer without being restarted.

If `ready` fails on every task, check RDS Proxy and IAM database authentication: the component role needs `rds-db:connect` for its `DB_USER`, and the proxy needs the role's secret. Valkey is not part of readiness ([ADR 0044](../adr/0044-valkey-failure-policy.md)): while it is down, `ready` stays up and reports `valkey: degraded`, and authenticated requests answer 503 with `PLATFORM.DEPENDENCY.UNAVAILABLE` until it is back.

## Telemetry

In AWS each process exports logs, metrics and traces over OTLP/HTTP straight to OpenObserve, from Fargate and from Lambda; there is no Collector, sidecar or layer ([ADR 0046](../adr/0046-providers-and-telemetry-per-environment.md)). `service-base` sets `OTEL_EXPORTER_OTLP_ENDPOINT` and the sampler, and delivers `OTEL_EXPORTER_OTLP_HEADERS` from the OpenObserve secret, through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda. A Lambda function flushes its telemetry before each invocation returns, and gives up on the flush after 2 seconds.

- Traces use head sampling: `OTEL_TRACES_SAMPLER_ARG` keeps every new trace in `dev`, 0.2 in `staging` and 0.05 in `prod`, and a trace with a sampled parent follows its parent. Logs and metrics are not sampled, so look a request up by its log first; its trace may be missing in `staging` and `prod`.
- HTTP and `fetch` spans carry the path but no query string, so a token in a query never reaches OpenObserve.
- No telemetry from a service: check that the platform stack has OpenObserve (`observability` output) and that the task has `OTEL_EXPORTER_OTLP_ENDPOINT`. Without OpenObserve, `service-base` starts the services with `OTEL_SDK_DISABLED=true` and the logs go to stdout and CloudWatch Logs. A 401 from OpenObserve in the task logs means the headers do not match the root password: see [rotating service secrets](secret-rotation.md).

OpenObserve has no public entry: its internal ALB admits only the VPC CIDR. To open the console, forward a local port to the OpenObserve task with ECS Exec and SSM:

```bash
TASK=$(aws ecs list-tasks --cluster <name_prefix> --service-name openobserve --query 'taskArns[0]' --output text)
RUNTIME=$(aws ecs describe-tasks --cluster <name_prefix> --tasks "$TASK" \
  --query 'tasks[0].containers[?name==`openobserve`].runtimeId | [0]' --output text)
aws ssm start-session --target "ecs:<name_prefix>_${TASK##*/}_${RUNTIME}" \
  --document-name AWS-StartPortForwardingSession --parameters '{"portNumber":["5080"],"localPortNumber":["5080"]}'
```

Then open `http://localhost:5080` and sign in with `ZO_ROOT_USER_EMAIL` and `ZO_ROOT_USER_PASSWORD` from the OpenObserve secret (`<name_prefix>-openobserve-root`).

## Alarms

Every alarm notifies the alarm topic of the `platform` stack, which emails the address of `ALARM_EMAIL` ([ADR 0046](../adr/0046-providers-and-telemetry-per-environment.md)).

| Alarm                                                                                    | Stack       | What to do                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<name_prefix>-<service>-api-5xx-rate`                                                   | `service`   | Look up the 5xx answers of the service in OpenObserve by `status`; check its dependencies with `GET /health/ready`                                                                                                |
| `<name_prefix>-<service>-api-p99-latency`                                                | `service`   | Find the slow spans of the service; check RDS CPU, pinned proxy connections and Valkey                                                                                                                            |
| `<name_prefix>-<service>-api-no-healthy-targets`                                         | `service`   | The Fargate API has no healthy task: read the stopped tasks of its ECS service and their logs, then `GET /health/ready`                                                                                           |
| `<name_prefix>-<service>-sagas-awaiting-intervention`                                    | `service`   | A saga stopped in `RequiresIntervention` or `CompensationFailed`: see [Sagas](#sagas)                                                                                                                             |
| `<name_prefix>-billing-unexpected-payments`                                              | `service`   | An approved charge arrived for an invoice that was already paid: find `approved charge recorded on a paid invoice` in the billing log, check the attempts of that invoice and refund the charge with the provider |
| `<name_prefix>-<function>-errors`, `-async-dlq-not-empty`                                | `service`   | Errors of a Lambda function, or failed asynchronous invocations waiting in its DLQ                                                                                                                                |
| `<queue>-dlq-not-empty`, `<queue>-dlq-oldest-message-age`                                | `messaging` | Messages in a DLQ: see [Queues and DLQs](#queues-and-dlqs)                                                                                                                                                        |
| `<queue>-oldest-message-age`                                                             | `messaging` | A consumer stopped or falls behind: check the worker or consumer of that queue                                                                                                                                    |
| `<name_prefix>-rds-*` (CPU, free storage, memory, pinned proxy connections, replica lag) | `data`      | Scale the instance or its storage, or find the queries that pin proxy connections                                                                                                                                 |
| `<name_prefix>-valkey-memory`                                                            | `data`      | The cache is near its storage limit and stops accepting writes when it reaches it: raise `valkey_cache_usage_limits`                                                                                              |

The 5xx rate of a Fargate API comes from its target group on the internal ALB. A Lambda API and the sagas count through CloudWatch embedded metric lines on stdout (`ALARM_METRICS_ENABLED`, namespace `Platform`, dimension `Service`): `HttpServerErrors` for each 5xx answer, over the invocations of the function, `SagasAwaitingIntervention` for each saga that stops for a person, and `UnexpectedPayments` for each approved charge billing records on an invoice that was already paid. The counters come from the process that made the transition, so one that dies right after it does not count it; the saga still waits in its shard.

## Jobs

Jobs are `ScheduledJob` instances run by `@platform/scheduling` with a lock in Valkey, so each one runs on a single task at a time. While Valkey is down every run is skipped and the next occurrence tries again.

| Service       | Job                                                                                                                                | What it does                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| identity      | `identity.clean-up-tenant-moves`                                                                                                   | Deletes the source of moves once the grace period has passed |
| identity      | `identity.rotate-login-attempt-partitions`                                                                                         | Creates and drops login attempt partitions                   |
| identity      | `identity.expire-invitations`, `identity.purge-password-resets`, `identity.sweep-reserved-lookups`, `identity.flush-api-key-usage` | Identity maintenance                                         |
| tasks         | `tasks.purge-deleted`                                                                                                              | Deletes removed tasks once their retention has passed        |
| notifications | `notifications.retry-deliveries`                                                                                                   | Retries failed email and push deliveries                     |
| notifications | `notifications.purge-read`                                                                                                         | Deletes old read notifications                               |
| reports       | `reports.expire-runs`                                                                                                              | Expires run results                                          |
| reports       | `reports.backfill-projections`                                                                                                     | Backfills projections from tasks and billing changes         |
| billing       | `billing.close-invoice-periods`                                                                                                    | Closes periods and issues invoices                           |
| billing       | `billing.advance-dunning`                                                                                                          | Advances dunning for failed invoices                         |

Every service also runs the outbox relay, the retention of the outbox and of `processed_messages`, and `SagaRecoveryJob` if it orchestrates sagas. A job that does not run is usually a lock held in Valkey by a dead task: the lock expires on its own with its lease; do not delete it by hand unless the owning task no longer exists.

## Queues and DLQs

Every queue in `topology.json` has its DLQ. A message reaches the DLQ when its handler failed with a non-retryable error or ran out of attempts.

1. Read the message from the DLQ and look up its `traceid` in the logs in OpenObserve: the consumer log gives the error code. Its trace may be missing outside `dev`, where traces are sampled.
2. If the error was transient (a dependency was down), redrive the DLQ to its queue with the SQS console or `aws sqs start-message-move-task`. The consumer processes it only once: `processed_messages` recognizes an already completed message.
3. If the error was in the content (`PLATFORM.MESSAGING.INVALID_ENVELOPE`, `IDEMPOTENCY_CONFLICT`), do not redrive it: fix the producer and discard the message.

## Sagas

A saga in `Suspended` resumes on its own. One in `RequiresIntervention` or `CompensationFailed` needs a person, and raises the `sagas-awaiting-intervention` alarm of its service: check the log (`saga.instances` and `saga.step_log` on the tenant's shard) for the failed step and its code, fix the cause, and resume or compensate it from the backoffice.

## Common errors

| Code                                 | What it means                                                  | What to do                                                                                 |
| ------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `PLATFORM.SHARDING.TENANT_MIGRATING` | The tenant is being moved; the write waited and did not get in | Nothing: the client retries with `Retry-After`. If it lasts, check the move                |
| `PLATFORM.SHARDING.WRONG_REGION`     | The tenant lives in another region                             | The front retries on its own against `details.apiBaseUrl`; check `REGIONS` if no URL comes |
| `PLATFORM.SHARDING.UNKNOWN_TENANT`   | The service directory does not have the tenant                 | Check that the identity seed ran and that the tenant signup finished                       |
| `PLATFORM.SHARDING.KEY_MISSING`      | A query ran without a tenant or a shard key                    | It is a programming error: fix the use case                                                |
| `BILLING.QUOTA.EXCEEDED`             | The tenant reached its plan's limit                            | The tenant changes plan; support can check usage in billing                                |

## Configuration

Each service validates its configuration at startup and does not start with an invalid value; the log names the variable. The common variables are in `backend/.env.example`. The tenant move variables (`TENANT_MOVE_*`, `TENANT_WRITE_GATE`) and the region variables (`REGIONS`, `SERVICE_REGION`) are described in [moving a tenant](tenant-move.md).
