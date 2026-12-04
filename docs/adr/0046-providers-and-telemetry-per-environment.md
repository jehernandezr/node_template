# 0046. Providers per environment and telemetry in AWS

- Status: Accepted
- Date: 2026-11-26
- Revision: 2026-11-30 (TLS to the data stores and response validation per environment; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), I-20 and I-02; built by [correction cycles C1 and C4](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))
- Revision: 2026-12-03 (no `AWS_ENDPOINT_URL` in a stack, and the scheduled job alarm; [2026-12-03 verdict](../audits/2026-12-03-architecture-verdict.md), N-18 and N-09; built by [correction cycles D2 and D5](../plan/f12-infra-and-deployment.md#correction-cycles-2026-12-03-verdict))
- Related: [ADR 0004](0004-observability-opentelemetry-openobserve.md), [ADR 0031](0031-reports-billing-identity-sagas.md), [ADR 0044](0044-valkey-failure-policy.md)

## Context

The prod tfvars use `BILLING_PAYMENT_PROVIDER = "fake"` with an approved outcome, so every invoice would be marked paid without a charge. No real push provider exists, and the safeguards that reject the console mailer depend on `NODE_ENV`. ADR 0004 sends telemetry through a Collector (an ADOT layer in Lambda, a sidecar in Fargate) that no stack builds, with tail sampling that only the local Collector has. No alarm list exists per service.

## Decision

- **Providers per `DEPLOY_ENVIRONMENT`** ([ADR 0044](0044-valkey-failure-policy.md) makes it the only safeguard source):

| Variable                     | `local` | `dev`              | `staging`, `prod`                        |
| ---------------------------- | ------- | ------------------ | ---------------------------------------- |
| `BILLING_PAYMENT_PROVIDER`   | any     | `fake` or `none`   | `none`                                   |
| `NOTIFICATIONS_PUSH_SENDER`  | any     | `memory` or `none` | `none`                                   |
| `IDENTITY_MAILER`            | any     | `notifications`    | `notifications`                          |
| `NOTIFICATIONS_EMAIL_SENDER` | any     | `ses`              | `ses`                                    |
| `IDENTITY_SMOKE_ACCOUNT`     | allowed | allowed            | allowed in `staging`, rejected in `prod` |

- A value outside its column fails configuration validation at start-up.
  - No stack sets `AWS_ENDPOINT_URL`; a `service-base` test fails when the shared environment carries it. Only `runtime.json` of the emulator sets it.
- **Transport and response validation.** Outside `local`, `DB_SSL` and `VALKEY_TLS` must be true and the config schema rejects false. Response validation against the contract is on outside `prod`; in `prod` a violation is logged and counted, not failed.
- **`none` payment provider.** It never charges: closing a period issues the invoice and leaves it `Issued`, so no invoice becomes `Paid` or `Failed` and delinquency never starts. It is replaced when a real provider lands.
- **`none` push sender.** It delivers nothing and records the push as skipped; notifications still reach the inbox and email. It is replaced when APNs, FCM and Web Push land.
- **Telemetry in AWS.** The OpenTelemetry SDK in each bundle exports OTLP/HTTP straight to OpenObserve, in Fargate and in Lambda (which flushes before the handler returns, waiting at most 2 seconds so an unreachable OpenObserve cannot hold every invocation until its timeout). No Collector runs in AWS: no sidecar and no ADOT layer. `service-base` sets `OTEL_EXPORTER_OTLP_ENDPOINT` and delivers `OTEL_EXPORTER_OTLP_HEADERS` from the OpenObserve secret, through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda; Lambda reads that map after the SDK started, so the exporters take their headers from a factory the bootstrap refreshes. Traces use head sampling, `parentbased_traceidratio` with `OTEL_TRACES_SAMPLER_ARG` 1.0 in `dev`, 0.2 in `staging` and 0.05 in `prod`; logs and metrics are not sampled. HTTP and `fetch` spans carry no query string. Without OpenObserve the services start with `OTEL_SDK_DISABLED`. The Collector with tail sampling stays in the local stack.
- **OpenObserve** runs in the `platform` stack with compute, behind its internal ALB, and its security group admits only the VPC CIDR. Operators reach the console through SSM port forwarding (ECS Exec on the OpenObserve task). Its root credentials are in [ADR 0041](0041-secrets-and-database-credentials.md).
- **Alarm catalog per service**, created by the `service` stack and sent to the `platform` alarm topic (email from the user): 5xx rate, p99 latency, sagas in `RequiresIntervention` or `CompensationFailed`, and scheduled jobs that fail. The DLQ not empty and oldest message age alarms of its queues come from the `messaging` stack, which owns every queue, and each Lambda function keeps its errors and async DLQ alarms. Per environment from `data`: RDS CPU, free storage, replica lag, pinned proxy connections, Valkey memory.
- **Alarm counters.** CloudWatch alarms cannot read OpenObserve, so what only a process knows reaches CloudWatch as embedded metric format lines on stdout, which Fargate and Lambda send to CloudWatch Logs (`ALARM_METRICS_ENABLED`, namespace `Platform`, dimension `Service`): `SagasAwaitingIntervention` for each saga that stops for a person, `HttpServerErrors` for each 5xx answer of a Lambda API, whose rate is over the invocations of the function, and the counters only one service writes, which its `alarms.counters` names in the `service` stack: `UnexpectedPayments` for an approved charge billing records on an invoice that was already paid. A Fargate API reads the 5xx rate and the latency from its target group on the internal ALB, and alarms when the target group has no healthy target: the ALB then answers 502 to 504 itself, which counts only in `HTTPCode_ELB_5XX_Count` (no `TargetGroup` dimension), and the target metrics stop. `ScheduledJobFailures`, with the job name as a dimension, for each run of a scheduled job that throws or reports failed items; every `service` stack alarms on it.

## Consequences

### Positive

- No fake reaches `staging` or `prod`, and no adapter pretends to charge or deliver.
- Telemetry needs no extra container or layer, and a span reaches OpenObserve with one hop.

### Costs

- Billing in `staging` and `prod` issues invoices nobody collects until a real provider exists.
- Head sampling can drop a trace with an error in `staging` and `prod`; tail sampling in AWS is a backlog item.
- Changing the telemetry backend means changing the exporter endpoint and headers of every service.
- The alarm counters come from the process that made the transition: one that dies right after it commits does not count it, although the saga still waits in its shard.

## Alternatives considered

- Keep `fake` with a failing outcome in prod: invoices would fail and suspend tenants.
- The Collector as a Fargate sidecar and an ADOT layer: one more container per task and one more layer per function, for tail sampling F12 does not need.
- A public OpenObserve with its own login: one more public entry point.
