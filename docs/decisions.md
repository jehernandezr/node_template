# Decisions and pending work

The owner's decisions for this repository, newest first, and the pending work in order. Any agent reads this before starting.

## Pending work, in order

1. One local environment: the emulator. It holds everything a deployed environment has (databases, caches, queues, the emulated AWS services, OpenObserve), with one set of images. Terraform is applied to it the same way as to dev, staging or prod, and controls the environment, so local works like production. Done: the emulator compose is the only development stack; `backend/docker-compose.yml`, `local.sh`, the region B databases, the Collector and the old LocalStack-only `local` Terraform values are gone.
   Done too: the emulator has one AWS endpoint, a router that sends each call to LocalStack or Moto by the service that signed it and never to AWS, so the services and Terraform reach it with `AWS_ENDPOINT_URL` alone.
   Done too: every stack (`global`, `network`, `platform`, `messaging`, `data`, `edge`, and `service-base` and `service` of a service) deploys to the emulator with `deploy-aws.sh`, unchanged, a second plan changes nothing and the destroy removes them; the gaps the emulators had there (EFS backup policy, VPC Lattice reads and deletes, SES v2, security group rule descriptions, ECS service settings, SES receipt rule deletes, CloudWatch alarm tags and CBOR responses, cleared SQS redrive allow policies, RDS on the emulator PostgreSQL with its master user, managed secret, parameters and Performance Insights, ElastiCache serverless and user groups, the Serverless Application Repository and its rotation application (which sets the new password as an escaped literal, because PostgreSQL takes no bind parameter in `ALTER USER`), Lambda VPC configurations and architectures, CloudFront policies and distribution read-back, Application Auto Scaling tags, ECS steady state and service deployments, budget subscribers and tags, Lambda KMS keys) are closed by the modules of `backend/infra/emulator/moto` and `backend/infra/emulator/localstack`, and SES v1 moved to Moto.
   Done too: the ECR data plane is the `ecr` registry of the emulator, and the pipeline scripts read the registry address from `GetAuthorizationToken` instead of building it.
   Done too: the ECS data plane is an agent inside Moto (full profile): each service runs its desired count of containers from its current task definition, each RunTask task runs once and stops with the exit code of its container, and a task changes status only when its container does.
   Done too: the application load balancer data plane is served by Moto (full profile): the DNS of the emulator, which the task containers use, resolves the DNS name of each load balancer to Moto, which listens on the port of each listener, issues the certificate of each name from the emulator CA and serves each request by the rules of its listener, forwarding to the targets the ECS agent registers for each service container.
   Done too: the HTTP API data plane is served by Moto as well: the endpoint of each HTTP API resolves to Moto, which chooses the route of each request as API Gateway does, runs its Lambda REQUEST authorizer in LocalStack, and sends it through the VPC link to the listener of the internal load balancer or to its Lambda function.
   Done too: the CloudFront data plane is served by Moto: each distribution answers at its domain name and alternate names by its cache behaviors, origin request and response headers policies, S3 and custom origins and custom error responses; the DNS of the emulator resolves the names of the Route 53 hosted zones through their records, and the host reaches them through the HTTP proxy of the full profile.
   Done too: LocalStack starts each function on the runtime image the engine holds, pulling only a missing one, and gives each function container the router of the emulator as its AWS endpoint.
   Done too: SES receiving runs in Moto: a message sent to a recipient the active receipt rule set covers reaches the SNS topic of each SNS action as a Received notification, so the smoke reads the test inbox queue on the emulator as in AWS and the Moto mailbox (`SMOKE_MOTO_URL`) is gone.
   Done too: the VPC Lattice data plane is served by Moto: each service answers at its DNS name in the VPC Lattice format, checks the SigV4 signature of an RPC against the STS session that signed it and the auth policies of its service network and service, routes by its listener rules and forwards to its IP targets (which the ECS agent registers from the VPC Lattice configurations of a service) or Lambda targets with the identity of the caller; each task container runs with a session of its task role.
   Done too: the simulated deploy and the staging rehearsal are gone, with the emulator Terraform overrides, `drift.json`, `runtime.json`, `coverage.json`, the copy of the Terraform tree and every pipeline replacement (`ONE_OFF_TASK`, `SERVICE_STABLE`, `CRANE`, `SMOKE_BASE_URL`): `emulator:deploy` runs the steps of `deploy.yml` on the emulator for the values of `dev` (or `staging`, `prod` in their own accounts), and the load balancers check the health of their targets as ELB does. The emulator deploys the values of the real environments, so there is no `local` environment of its own. The AWS calls of every stack are no longer committed: the `emulator-deploy` CI job deploys and destroys `dev` with `--record` and runs `deploy-policy.spec.ts` on the calls it recorded, so the deploy policy is checked on every run without a PR or the owner's machine.
   Done too: `emulator:deploy` deploys `dev` from a reset and `deploy-smoke` passes on it. Each gap it hit is closed in the emulator as AWS behaves: ElastiCache users become ACL users of the Valkey cluster, `amazonaws.com` names reach the AWS router and LocalStack names each queue by its AWS URL, a Route 53 alias reaches the data plane it points at, each Lambda function resolves through the DNS of the emulator as a function in a VPC uses its VPC resolver, task output reaches CloudWatch Logs, and each Lambda version starts an execution environment before it becomes Active. It also surfaced real bugs, now fixed: the service stack checked `/health` instead of `/health/ready`, only identity's seed ran, and the deploy-smoke inbox ignored `AWS_ENDPOINT_URL`.
   Done too: the CI job `emulator-deploy` replaces the local smoke: it runs `emulator:deploy` for `dev`, which ends with `deploy-smoke` reading the test inbox queue SES receiving feeds, as in AWS. Mailpit, the SMTP sender of notifications, the `mailpit` mailbox of deploy-smoke (with `SMOKE_MAILBOX`) and `backend/infra/local` are gone.
   Verified: the CI job `emulator-deploy` brings the emulator up, deploys `dev` with `emulator:deploy` and passes `deploy-smoke` on every pull request (green on #160 to #166).
2. `null` over `undefined` (rule below). Done: every library and app follows it, and `guards/no-undefined-absence` also rejects an indexed element returned as is where `null` marks absence. Its baseline keeps three files on purpose: the TypeORM transformers, which TypeORM calls with `undefined` for an omitted column, and the Express body reader, whose empty body is `undefined`.
3. Terraform. Done: it knows no local environment: `environment` is `dev`, `staging` or `prod`, the stacks lost `aws_endpoint_url` and every LocalStack branch, and `variables_common.tf` is one file that each stack links. `platform` lost `compute_enabled`, the switch of the old local environment: every environment has compute. Each service declares its one-off tasks (`one_off_tasks`, kept equal to its one-off entrypoints by a guard) and the secrets a task fills (`task_secrets`) as data, and `service-base` names no service.
4. PaaS. Done: the design is the "Company console (PaaS)" section of ARCHITECTURE. Done too: every service answers `<service>.tenant-directory.describe.v1`, billing answers `billing.usage.summary.v1`, and the sagas service lists the unsettled sagas of a tenant with `sagas.sagas.list-unsettled.v1`. Identity issues the `aud: backoffice` token with `POST /v1/auth/backoffice-token`. The `backoffice-api` BFF answers `GET /v1/companies/{tenantId}` with the panels the operator's platform roles see. The tenant detail of the `backoffice` microfrontend shows that console. `GET /v1/companies` pages the companies of the region from identity's `identity.tenants.list.v1`, which reads `tenants` on every shard. The tenant list of the microfrontend reads that route. `POST /v1/companies/{tenantId}/suspend` and `/reactivate` change the status through identity with the operator as actor and the reason in `audit_log`. `POST /v1/companies/{tenantId}/sagas/{sagaId}/intervene` retries, compensates or resolves a stopped saga through `sagas.sagas.intervene.v1`. The tenant detail of the microfrontend suspends and reactivates the company and retries, compensates or resolves its stopped sagas. `POST /v1/companies/{tenantId}/move` and `GET /v1/companies/{tenantId}/move-targets` (`SuperAdmin` only) start a move through `identity.tenant-moves.start.v1`, with the operator and reason in `tenant_moves`, and the tenant detail moves the company. The console carries the company itself from `identity.tenants.get.v1`, and the microfrontend has a live manifest, `backofficeLiveManifest`, with the company list and the company page; the overview, sagas and dead-letter queues stay demo only until the API publishes them.
5. Sagas as orchestrators owned by their services (the decision is under "Sagas: the orchestrator and its log"). Done: no library holds the engine; the `sagas` service exists with its database, the status route, `sagas.sagas.get.v1` and `sagas.sagas.list-unsettled.v1`; the saga log on its own sharded database set, placed by saga id and reached directly by each service that runs sagas; `@apps/sagas/engine` as the only importable code, with the three definitions back in identity, which runs them in its own process; the `sagas.saga.start.v1` command and the `sagas-start` queue gone; each forward step's log entry records its compensating RPC and payload, and a compensation reads only the log; `SagaManager.recover` finishes a saga from its log alone, by the sweep rules below, and each instance records its step count for it; the sagas service's recovery job sweeps every type and recovers the sagas their owner abandoned.
   Done too: `sagas.sagas.intervene.v1` acts on a saga stopped in `RequiresIntervention` or `CompensationFailed`, under its lease: `retry` resumes it in its direction, `compensate` undoes a saga stopped going forward (`PLATFORM.SAGA.COMPENSATION_REQUESTED`), and `resolve` closes it as `Resolved`, a settled and purgeable status, with the operator's reason. The recovery job picks up a retried or compensating saga.
6. Queries without hand-written SQL. Done: only migrations write SQL by hand (`queryRunner.query`); `guards/no-hand-written-sql` rejects `query(` anywhere else outside the tests, with no baseline left. `EntityQueries` in `@platform/persistence` is our query layer, the only code that composes SQL from the entity metadata: `insertIfAbsent`, `upsert` (overwrite, accumulate, greatest, increment or clear on conflict, keep the first value, change only when a version or progress `advanced`, only `when` the stored row matches, by equality, `null`, `AtMost`, `ArrayHas` or `OlderThan`, with `version` and `updated_at` bumped), `aggregate` (counts with filters and sums, grouped by properties and by period), `updateQuietly` (keeps `version` and `updated_at`, for a field such as a last-used instant), advisory locks (`lock` and `unlock` on an `AdvisoryLock`, shared or exclusive, per session or per transaction), the session calls (`ping`, `setLocal`, `readOnly`) and the partition calls (`ensurePartitions`, `partitionsOf`, `dropPartition`). Everything else uses the repository API or the query builder: the claim tables, the outbox claim (`DISTINCT ON`, `FOR UPDATE OF ... SKIP LOCKED`), the directory store (`ArrayOverlap`), the write fence over `TenantWriteFenceEntity` (now in `@platform/persistence`, beside the fence), the move checkpoints, the migration generator (`createDatabase`, `dropDatabase`) and the search index, whose hybrid mode fuses the lexical and semantic candidate lists in code. The guard allows two more files, both of the tenant move: `TableCopier`, which copies manifest tables that have no entities by their primary key read from the catalog, and `LogicalReplicationTransfer`, which manages publications, slots and subscriptions TypeORM has no API for.
   Done too: the services write no SQL text in their criteria either. Each adapter states its conditions, orderings and selections with the entity's find options (`find`, `delete`, `update` with `In`, `LessThan`, `IsNull`, `And`, `lock`), the fence of the maintenance passes is the typed operator `TenantWriteFence.unfencedTenant()` (or `unfencedVia(parent)` for a row that takes its tenant from a parent row), and `EntityQueries.aggregate` gained `max` for the usage ledger. `guards/no-string-condition` rejects a string in `where`, `orderBy`, `select`, `groupBy`, a join or `Raw` outside the platform libraries, which keep the claim, outbox and search queries.
7. A name for internal RPCs. Done: the owner chose "RPC"; code, contracts, generated Dart and docs say `defineRpc`, `RpcDefinition`, `@InternalHandler` and `rpcs`.
8. Review of the platform libraries: one-class files that belong with their only user, code repeated across libraries or apps that should be one shared class, and libraries that should be merged, without adding abstractions nobody needs. Done: the test doubles repeated across libraries are one class each, in the `test-utils` of the library that owns the port: `RecordingLogger` (`@platform/observability`), `InMemoryMetrics` with `increments` and `records` (`@platform/observability`), `Eventually`, `Deferred` and `InMemoryTransactionManager` (`@platform/kernel`). `PeerUnavailableError` is one error in `@platform/internal-api` that answers `PLATFORM.DEPENDENCY.UNAVAILABLE`. Kept on purpose: the AWS `PollUntil`, which drives a poller round by round; the cache, persistence and service transaction doubles, each faking a different behaviour; the two `PurgeErasedUsersUseCase`, which share only `UserErasures` and purge different data; the one-class enum and options files, which the structure rules require; and `criteria`, `quotas`, `flags` and `metering` as separate libraries, because each has its own concern and its own users.
9. A general review of what else needs fixing, with ARCHITECTURE and this file brought up to date as it goes. Done: every file path quoted in ARCHITECTURE, this file, the skills and the package READMEs was checked against the tree. The stale ones (the repository layout, the runbook's service count, the emulator ports, contract registration, the unsettled-sagas handler and the account microfrontend's screen builders) were fixed. No `TODO` or skipped test is left outside vendored code.

Open topic to talk about with the owner: the generated tables that CI checks (`docs/runbooks/configuration.md`, `docs/identity/access-matrix.md`, `docs/quality/rule-checks.md`) stay until then.

Optional, only if the owner asks: Lambda or gRPC transports; repeating an uncertain step before compensating it.

## Working agreements

- Develop everything, deploy nothing: no `terraform apply`, no real AWS deploy.
- Nothing is deployed and no database holds data, so there is no expand/contract: a schema change edits or deletes the migrations as if the old shape never existed.
- English in the repository (code, docs, skills, commits, PRs); Spanish when talking to the owner.
- No AI attribution in commits or PRs.
- Do not start subagents, except at most a cheap model for mechanical work.
- pstack stays the way of working: almost everything is solved with it.
- `docs/ARCHITECTURE.md` and `docs/decisions.md` change with every change to the code. Each PR keeps them up to date, organized and readable for a human first.
- Every rule and every closed finding needs a mechanical check where one is possible. The review-only ceiling in `docs/quality/rule-checks.md` only falls.
- Each change is its own PR. It is merged only with CI green, after the local checks: typecheck, lint, unit tests, `test-int` of the affected projects and `platform-flow:e2e`.
- Speak to the owner with a single numbered list of pending work. Never use internal labels.

## Decisions

### Emulator deploy in CI (2026-12-12)

- A pull request deploys `dev` on the emulator and runs `deploy-smoke`, with the services deployed at the same time. The destroy, the recording of the AWS calls and the deploy policy check run on `main` only, after the merge.
- The job runs only when a deployed input changes: services, libraries, contracts, infrastructure, the deploy smoke suite or the pipeline. A change to docs, the front or the repository tooling skips it.
- A failed run uploads the container logs, so the error of a service that answered a failed smoke check can be read.

### Local environment (2026-12-06)

- A stack bug the emulator finds is fixed in the stack: the edge stack no longer puts a `depends_on` on the CloudFront module, which deferred its data sources and left the managed policy ids unknown in the plan, an error AWS would raise too.

- There is one local environment, the emulator, with every database, cache, queue and AWS service inside, and one set of images. Terraform deploys to it as to any other environment. Nothing else is invented for local development.
- The emulator is agnostic of Terraform: it is a fake AWS account, and the same stacks and values deploy to it unchanged, pointed at it only by the AWS endpoints and test credentials of the environment. No override files, no emulator branches in the stacks; a gap of the emulator is closed in the emulator, with no exception.
- The emulator is one, and it is completed wherever it lacks something AWS has (2026-12-08): the data planes the deployed services use run inside it, ECS (the tasks of every service and every one-off task, from their task definitions), ECR (the images, pushed and pulled by the address ECR answers), the load balancers (from their listener rules and target groups) and VPC Lattice (the internal RPCs, with their IAM authentication). The deploy scripts read every address from the API instead of building it, so they reach the emulator as they reach AWS, and no step of the pipeline is replaced.
- Nothing runs locally that AWS does not have: telemetry goes from the services straight to OpenObserve (no Collector), and mail goes through the emulated SES (no Mailpit). OpenObserve runs in both profiles of the emulator, with one image.

### Documentation and agents (2026-12-06)

- The documentation is `docs/ARCHITECTURE.md` (backend, front and "Operating the platform"), `docs/decisions.md`, the skills and two agents (`backend`, `frontend`). ADRs, plans, audits, design notes, runbooks and the old squad agents and workflow are gone.
- Both agents follow the owner's way of working with pstack; each puts the emphasis on its side.
- Every PR keeps `docs/ARCHITECTURE.md` and `docs/decisions.md` current, organized and readable for a person first.

### Sagas (2026-12-06)

- There is no pivot. Every step that changes data is undone, and its response or the saga state carries what the compensation needs.
- Any failure of a step that can be undone compensates every finished step in reverse: a business error, a protocol violation, retries exhausted (`PLATFORM.SAGA.RETRIES_EXHAUSTED`) or the deadline, also while suspended. The next retry is never scheduled after the deadline. Only a failing compensation ends in intervention.
- The only exception is a `forwardOnly` step: idempotent, retried until done, allowed only at the end of a saga. An exhausted forward-only step asks for intervention.
- Every saga has `maxLifetimeMs`, one day by default; a start can only shorten it. Lifetime plus the longest suspension must fit in the time participants keep an RPC's result.
- Erasing a user is a soft delete: one mark per user per service, not per row, plus a purge job after a grace period. Restoring removes the mark.
- The tenant move is one saga: `sync`, `finalize` and `point` in every service are undoable (`abort`, `unpoint`), and `reopen` and `FinishTenantMove` are forward-only. It is not split into a prepare saga and a switch saga.
- The old `identity_sagas` table and migrations are gone; the status route of a saga now lives in the sagas service. Where sagas run is decided under "Sagas: the orchestrator and its log" (2026-12-12).

### Sagas: the orchestrator and its log (2026-12-12, replaces "Sagas service" of 2026-12-11)

- Sagas are orchestrated. A flow that needs no undo stays as event choreography.
- Each service owns the sagas of its business. A saga definition is a class that extends `Saga`. Identity defines `TenantOnboarding`, `DeleteAccount` and `MoveTenant`, starts them with `SagaManager` and runs them in its own process. No definition lives in the `sagas` app.
- The orchestrator is the `sagas` module of the `sagas` app: `Saga`, `SagaManager` and the store of the saga log. It is the only code of an app that another app may import, through `@apps/sagas/engine`. Nothing outside that module reaches the saga database. A guard enforces both rules.
- The saga log is its own database set: the `sagas` catalog and its shards. Each saga is placed on a shard of that set by its id through the consistent hash ring of `@platform/sharding`. The catalog's saga directory records which shard holds the saga, so adding shards never strands a running saga. For each step the log records:
  - the RPC called, its payload and its response;
  - the compensating RPC and its payload, and whether the step is forward-only. The payload is built from the state at dispatch and again from the state the step leaves when it succeeds. A payload that needs the step's response is only ready after it succeeds; undoing a step whose payload was never built asks for intervention.
- A compensation reads its RPC and payload from the log, never from the saga's code, so any process can finish it.
- A service that runs sagas writes its log directly to that database from the same process as the step, with no RPC hop, so a network gap between services never loses a step. Its connection comes from the `SAGA_LOG_DB_*` settings, which Terraform fills from the `sagas` service's database and IAM roles. Only the `sagas` service runs the schema migrations.
- A saga starts after the business transaction that needs it commits. The owning service retries its own suspended steps while it runs.
- The `sagas` service runs no business saga. It owns the schema and makes sure no saga is left unfinished. Its recovery job sweeps every saga type and finishes each orphan with `SagaManager.recover`. An orphan is a saga whose lease expired, or whose retry is overdue, for five minutes. Before it acts, `recover` checks the saga again and leaves it alone if anyone moved it.
- There is no `sagas.resume` queue (2026-12-13). Its messages would route by the saga's tenant. An onboarding saga abandoned before it places its tenant in the sagas service has no such tenant there, so its message would go to the dead-letter queue. The sweep's next pass already retries, and a saga that cannot finish asks for intervention, which raises the alarm.
- The sweep works from what the log recorded and never needs the saga's code:
  - a saga running forward is compensated from its last finished step;
  - a saga that was compensating keeps compensating;
  - a saga in its forward-only steps has its recorded step sent again until it is done, because those steps cannot be undone. It completes if that was the last step; if a later step was never recorded, nothing can send it, and the saga asks for intervention with `PLATFORM.SAGA.STEP_NOT_RECORDED`.
  - A saga undone this way ends with `PLATFORM.SAGA.ABANDONED`.
- The company console reads a company's unfinished sagas from `sagas.sagas.list-unsettled.v1`. It acts on one with `sagas.sagas.intervene.v1` (`retry`, `compensate` or `resolve`, with a reason); any other status answers `SAGAS.SAGA.NOT_STOPPED`.

### Module layout (2026-12-06)

- `modules/<m>/{domain/, ports/, application/, adapters/, handlers/, <m>.module.ts, index.ts}`.
- `domain/` and `ports/` form the core. They import each other and never import `application/`, `adapters/` or `handlers/`. Inside `domain/`, only a `*.service.ts` or a `*.policy.ts` imports `ports/`.
- `application/` is flat (`*.use-case.ts`, `*.input.ts`, facades, shared views), with only `sagas/<saga>/` and `__tests__/` as sub-folders. `adapters/` is flat (technology prefix and role suffix), with only `entities/`, `migrations/` and `__tests__/`. `handlers/` has no sub-folders.
- What goes in each layer:
  - The domain decides what is valid and how the state changes, with no I/O and no transactions.
  - A use case decides the order and the context (transaction, permissions, tenant, idempotency) and asks the domain to decide.
  - HTTP, queues, SQL and providers live only in `handlers/` and `adapters/`.
  - An `if` on the aggregate's state inside a use case belongs in the aggregate.
- DTOs are interfaces tied to their zod schema with `satisfies`.
- Reads are use cases. Internal RPCs are `RpcDefinition`s served by `@InternalHandler`; their ids stay `callId` on the wire.

### Code (2026-12-06)

- Relative imports name the `.ts` file (`./task.ts`); `.js` and extensionless imports are rejected.
- `null` over `undefined`:
  - `T | null` for values that may not exist: returns, entity and domain fields, contract outputs;
  - `?:` only for inputs a caller may omit;
  - an ESLint guard rejects `| undefined` in return and property types and `return undefined`, with a baseline that only shrinks;
  - the migration goes library by library: kernel, primitives and contracts first.

### Tests (2026-12-06)

- Suites are named by how much of a flow they cover. End to end is one complete business flow of many steps across every service it touches (`platform-flow`, `deploy-smoke`). Integration is a part of a flow: one app with real dependencies, or two apps in a sub-process.

### Earlier

- Shard routing is generic: the entry sets the tenant and repositories route by themselves (`forTenant`, `forUser`).
- Deploy smoke is black box: it signs up a new account and reads its emails from a mailbox.
- Billing plans are data (`BILLING_PLAN_CATALOG`).
- Infra scripts are TypeScript run by Node 24.
