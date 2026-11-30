# 0002. Hexagonal architecture and platform-agnostic design

- Status: Accepted
- Date: 2026-11-11
- Revised: 2026-11-14 (each port lives in the platform library of its capability, for example `CachePort` in `@platform/cache`, and the adapters in `libs/platform/adapters/<provider>`); 2026-11-30 (the import rule of the domain and the use cases, written as the code has it; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), I-09; its `check-structure` guard comes with [correction cycle C9](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))

## Context

The platform deploys on AWS, but moving to another cloud should not force a rewrite of the business logic. Each service needs an internal structure that separates the domain from NestJS, TypeORM and AWS.

## Decision

Strict hexagonal architecture. The domain imports only `@platform/kernel` and the enums and types of `@contracts/*`. A use case imports no TypeORM and no AWS, and from NestJS only the `Injectable` decorator of `@nestjs/common`, which marks it as a provider; `check-structure` rejects any other `@nestjs/*` import in `application/`. Each external capability is a port in `libs/platform/capabilities` with one adapter per provider, and each module chooses its adapter through configuration.

- `@aws-sdk/*` appears only in `libs/platform/adapters/aws`.
- Inputs (endpoints, events, jobs, internal operations and real time) are declared with platform decorators and call use cases.
- One input adapter per runtime translates Lambda, Fargate, container, Kubernetes or local into those declarations.
- The messaging topology, the jobs and the buckets are declared abstractly. The AWS Terraform reads those declarations.

## Consequences

Positive:

- Changing clouds means writing new adapters and different Terraform, without touching the business logic.
- Changing runtimes means changing the input adapter.

Costs:

- Each port has at least two adapters (AWS and local) to maintain and test.
- The dependency rule has to be checked in CI, or the separation erodes over time.

## Alternatives considered

The document does not compare this style with other architectures. It records alternative providers for each port:

- Topics: Google Pub/Sub or Kafka.
- Queues: RabbitMQ, or BullMQ on Valkey locally.
- Files: Google Cloud Storage or Azure Blob.
- Scheduled jobs: Cloud Scheduler or Kubernetes CronJob.
- Feature flags: flagd or AppConfig.
- Secrets: Vault.
- Compute: any container.
