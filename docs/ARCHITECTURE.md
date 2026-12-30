# Platform architecture

This document describes what the platform is and how it is built, backend and front. The owner's decisions and the pending work are in [decisions.md](decisions.md).

It describes what is built unless a section says **Planned, not built**. It changes with every change to the code and is kept readable for a person first.

## Summary

The platform is a reusable monorepo for building microservice backends in NestJS with TypeORM on PostgreSQL, hexagonal architecture and deployment on AWS. It replaces the `node_template` repository and serves as the starting point for any new product: you clone it, rename it and add services with a generator.

It comes with what every backend needs and is almost never done well from the start: identity with MFA, multitenancy, auditing, messaging with retries, recoverable sagas, files, notifications, usage-based billing and end-to-end traceability.

[docs/architectures](architectures/README.md) designs a cinema chain, a bank core, accounting for companies and persons, and a streaming platform on this template, and lists what the template is missing for each (G1 to G25).

**Principles that guide every decision**

- **Strict hexagonal.** The domain knows only the kernel and the enums and types of the contracts. A use case knows nothing about TypeORM or AWS, and takes from NestJS only the `Injectable` marker. Everything external comes in through ports.
- **Platform agnostic.** Moving from AWS to another provider means rewriting adapters, never business logic.
- **Types before strings.** Internal RPCs, events, queues, permissions, errors and jobs are named with enums. The compiler catches a rename.
- **Explicit contracts.** Each service publishes what it exposes (calls, events, errors) with runtime validation on both sides.
- **Everything leaves a trace.** Every request, message, saga step and table change is tied to a `traceId` and an actor.
- **Secure by default.** Every endpoint requires authentication unless it is declared public, and every internal RPC that changes data declares how it is reverted.

## Monorepo with Nx

The repository root is minimal. It holds two applications, `backend/` and `front/`, Nx as orchestrator and the repository tooling. Each application owns its libraries: nothing shared between backend and front lives at the root, and the front receives the contracts generated from the backend.

```text
backend/                       backend: all its external dependencies in backend/package.json
  package.json                 external dependencies with exact versions (the backend's only package.json)
  tsconfig.base.json           TypeScript options and library aliases (@platform/kernel...)
  dist/<app>/                  each app's bundle, built with esbuild (not committed)
  libs/
    contracts/platform/        @contracts/platform: contract kit and cross-cutting pieces
    contracts/<service>/       identity, tasks, notifications, reports, billing, sagas and
                               backoffice-api contracts
    platform/                  kernel, primitives, config, observability, persistence, criteria,
                               sharding, cache, bloom, resilience, rate-limit, messaging,
                               internal-api, scheduling, auth, http, service, flags,
                               search, realtime, quotas, agreements, metering and tenant-move
    platform/adapters/         aws, postgres and valkey: one adapter per provider
  apps/<service>/              identity, tasks, notifications, reports, billing, sagas, files, agreements,
                               webhooks and backoffice-api
  e2e/platform-flow/           the six services in one process (platform-flow:e2e)
  e2e/deploy-smoke/            HTTP smoke tests of a deployed environment (deploy-smoke:run, :local)
  tools/contracts-export/      exports the contracts to JSON (Nx project contracts-export)
  tools/app-bundler/           bundles the apps with esbuild into backend/dist/<app>/
  tools/generators/            service and module generators
  tools/platform-smoke/        smoke application of the platform libraries
  infra/terraform/             AWS modules, stacks and environments
  infra/scripts/               deploy-aws.sh, tf-validate.ts and utilities
  infra/emulator/              the one local environment: LocalStack, Moto, PostgreSQL, Valkey and OpenObserve
  infra/rehearsal/             emulator CLI, emulator deploy and artifact smoke
front/                         Flutter pub workspace
  apps/{web,mobile}/           shells
  microfrontends/              account, assistant, backoffice, billing, notifications, organization, reports, tasks, verifier, webhooks
  packages/                    api, auth, contracts, i18n, shell_core, shell_host, test_utils, tokens, ui, utils
  tools/                       contracts_gen, new_microfrontend, nx-plugin, check_deferred_chunks.dart and check_microfrontend_boundaries.dart
docs/                          ARCHITECTURE.md, decisions.md and the generated tables
.claude/                       backend and front skills, hooks and agents for the AI tools
nx.json  package.json  pnpm-workspace.yaml  pnpm-lock.yaml  .nvmrc  tsconfig.json
.github/  .husky/  commitlint.config.mjs  lint-staged.config.mjs  .prettierrc  renovate.json
```

**A single graph for backend and front**

- Each backend project is a `project.json` with its name and tags: `platform-persistence`, `contracts-identity`, `shared-utils`. The libraries are not npm packages: they have no `package.json` or `node_modules`, and they are imported through the aliases in `backend/tsconfig.base.json`. Nx reads those aliases to build the graph and enforce the boundaries between projects.
- `nx.json` registers the plugins `@nx/jest/plugin` (`test`) and `@nx/eslint/plugin` (`lint`), limited to `backend/**`. `typecheck` and `build` come from `targetDefaults`: each project declares them empty in its `project.json`.
- `front/tools/nx-plugin/index.cjs` reads the `workspace:` list in `front/pubspec.yaml` and registers each member as a project `front-<pubspec name>`: `front-shell_core`, `front-mf_tasks`, `front-web_shell`. Each one has `analyze`, `format-check` and, if it has a `test/` folder, `test`, all cached. The dependencies between Dart packages come from their `pubspec.yaml`.
- `front-contracts` depends on the projects in `backend/libs/contracts`. A contract change marks the front packages and microfrontends that use it as affected.
- The libraries are not compiled separately. Their target is `typecheck`: `tsc` without emitting over `tsconfig.lib.json` (production code) and `tsconfig.spec.json` (code and tests). Jest and the tools read the libraries' TypeScript through their aliases.
- Only the apps are bundled. An app declares `"build": {}` in its `project.json` and inherits the target from `nx.json`, which runs `backend/tools/app-bundler` with esbuild and leaves the result in `backend/dist/<app>/`. The libraries go into the bundle; the `node_modules` dependencies stay external.
- `pnpm nx affected -t lint test test-int typecheck build analyze format-check` is the everyday command and the CI one: `test` runs the unit tests with parallel workers and `test-int` the container suites (`test-int:ci` runs both with coverage, as the CI `test-int` job does).

**Services**

Each microservice is an app in `backend/apps/<service>` (an Nx project with `project.json`, without `package.json`) with its domain, its database, its migrations and its deployment. Built: `identity`, `tasks`, `notifications`, `reports`, `billing`, `sagas`, `files`, `agreements`, `webhooks` and `backoffice-api`. The assistant is not a service of its own: `tasks` serves it as the sample of the AI module. The identity design is in `docs/design/f4-identity.md`.

**Structure of each library**

```text
backend/libs/platform/kernel/
  project.json        name, tags and targets
  tsconfig.json       the one the editor uses (extends tsconfig.spec.json)
  tsconfig.lib.json   production code: src without __tests__
  tsconfig.spec.json  code and tests
  jest.config.cjs
  src/
    index.ts          entry point of the @platform/kernel alias
    id-generator.ts   IdGenerator port and UuidV7IdGenerator
    __tests__/
      id-generator.spec.ts
      utils/          FixedClock and SequentialIdGenerator, alias @platform/kernel/test-utils
```

Code goes directly in `src/`, without `src/lib/`. Each folder's tests go in its `__tests__/`, unit (`*.spec.ts`) and integration (`*.int.spec.ts`). Test doubles and support shared by several folders go in `src/__tests__/utils/`; if another library uses them, they are exported with the alias `@platform/<lib>/test-utils` (today `@platform/kernel/test-utils` and `@platform/rate-limit/test-utils`). Tests and their utilities hold no fixed or real data: ids come from `SequentialIdGenerator`, the production `UuidV7IdGenerator` on a fixed clock and a sequential random source, time from `FixedClock` and randomness from `FixedRandomSource`, and a harness exposes the ids its records use as named constants drawn from its own generator, so a spec reads `TasksHarness.TENANT` instead of repeating a UUID. A double extends the port or class it stands in for instead of a cast. Only a harness under `utils/servers/` and an end-to-end flow (`*.e2e.spec.ts`), which drive real servers, run on real time. An integration test that drives a running service takes its ids and its clock from that service (`IdentityTestApp.ids`, `app.get(IdGenerator)`): the Valkey and the saga log are shared by every suite of a run, so an id from a fresh generator would repeat across suites. Distinct instants of one spec are offsets of a single `FixedClock` anchor. A double of a framework class (TypeORM's `EntityManager`, a Nest application) extends that class over an unconnected `DataSource` or a `TestingModule`. `guards/no-fixed-test-data` enforces it, with an empty baseline.

**Internal structure of each module**

```text
backend/apps/<service>/src/
  <service>.service.ts            the service definition: name, config, contract, migrations, sharding
  <service>-service.module.ts     the root NestJS module: the business and platform modules
  <service>.config.ts             the environment variables of the process
  <service>.settings.ts           the typed settings injected into use cases and adapters
  entrypoints/                    http.ts, worker.ts, lambda.ts, migrate.ts, instrumentation.ts, ...
  shared/{enums,constants,types,utils}/   what the root or two or more modules use
  modules/<module>/
    <module>.module.ts            binds each port to its adapter; declares its migrations and tenant move manifest
    index.ts                      only if another module needs it: the facade
    domain/                       aggregates, value objects, errors, domain services
    ports/                        the abstract ports
    application/                  flat: *.use-case.ts (reads included), *.input.ts, facade; sagas/<saga>/
    adapters/                     flat implementations of the ports (typeorm-*.repository.ts, ...); entities/, migrations/
    handlers/                     who calls the module, one file each: *.controller, *.internal, *.consumer, *.job
```

The layout is fixed by. An adapter implements a port; a handler does not, it calls a use case and decides nothing. `entrypoints/<name>.ts` is bundled into `backend/dist/<service>/<name>.mjs`.

**What goes in each layer**

- `domain/` holds the business rules, which stay valid without HTTP, a database or other services:
  - aggregates and entities with their invariants and transitions (`task.close(by, now)`);
  - value objects that validate when built and never change;
  - domain errors and the domain events the aggregate emits;
  - domain services (`*.service.ts`, `*.policy.ts`) for rules across aggregates or rules that need to look something up. They are the only domain files that receive a port.

  The domain does no I/O, opens no transaction and does not know who calls it; time and ids come injected or as data.

- `ports/` says what the core needs from outside, in the domain language (`TaskRepository.findById`, `UserErasures.mark`).
- `application/` orchestrates:
  - a use case (`*.use-case.ts`, one per action, with its `*.input.ts`) takes the input, opens the transaction, loads aggregates through the ports, asks the domain to decide, saves, publishes to the outbox and returns a view;
  - facades (`*.facade.ts`) serve other modules of the same service;
  - the views, cursors and publishers that several use cases share, and `sagas/<saga>/`, also live here.

  A use case decides the order and the context (transaction, permissions, tenant, idempotency), never what is allowed.

- Where a rule goes: "is this valid?" or "how does the state change?" belongs in the domain; "in what order, in which transaction, with what data from outside?" belongs in the use case. An `if` on the aggregate's state inside a use case is a rule that belongs in a method of the aggregate.
- HTTP, queues, SQL and providers live in `handlers/` or `adapters/`, never in `domain/` or `application/`. The domain lint and `check-structure.mjs` reject infrastructure imports in both.
- Code reaches the database through the TypeORM repository API, its query builder or `EntityQueries` of `@platform/persistence`, which builds from the entity metadata what TypeORM cannot express (conditional inserts, upserts that accumulate or increment, quiet updates, advisory locks); only migrations write SQL by hand. `guards/no-hand-written-sql` rejects `query(` elsewhere. The only other exceptions are the tenant move's `TableCopier` and `LogicalReplicationTransfer`, which work on manifest tables without entities and on replication objects. A service states its criteria with the entity's find options (`find`, `delete` and `update` with `In`, `LessThan`, `IsNull`, `And`), never as SQL text: `guards/no-string-condition` rejects a string in `where`, `orderBy`, `select`, `groupBy`, a join or `Raw` outside the platform libraries. A maintenance pass leaves out the tenants that already moved with `{ tenantId: TenantWriteFence.unfencedTenant() }`, or `unfencedVia(parent)` when the row takes its tenant from a parent row.

**Dependency rules**

- Between projects, the `@nx/enforce-module-boundaries` rule in `backend/eslint.config.mjs` rules, by tags: `type:contracts` depends only on `type:contracts`; `type:util` on `type:util` and `type:contracts`; `type:platform` on `type:platform`, `type:util` and `type:contracts`; `type:tool` on contracts, utilities and platform. `pnpm nx affected -t lint` checks it.
- A service app (`type:app`) imports from another service only its `@contracts/<service>` package, never its internal code.
- Inside a module, `domain` and `ports` form the core: they import each other, `kernel`, the enums and types of `@contracts/*`, the service's `shared/` folder and the core of another module of the same service; inside `domain`, only a `*.service.ts` or `*.policy.ts` imports `ports`. `application` depends on `domain` and `ports`; `adapters` on `ports`, `domain` and `application`; `handlers` on `application` and `domain`. These layers are checked by the backend `check-structure.mjs`, which runs in CI.
- One public class per file, and the file is that class in kebab case. `check-structure.mjs` checks the folders of a service and of its modules and this naming rule.
- `@aws-sdk/*` only appears in `backend/libs/platform/adapters/aws` (`@platform/adapters-aws`); a `no-restricted-imports` rule blocks it everywhere else. It provides `SnsSqsEnvelopePublisher` (used by the outbox relay), `SnsSqsMessageBus`, `SqsPoller` (long polling, inside `SqsConsumerModule`, which is not global so it closes before `AwsModule`) and `SqsLambdaHandler` (Lambda with partial batch failures). Both use `SqsDeliveryProcessor`, which applies `ChangeMessageVisibility` and sends permanent failures to the DLQ. The runtime topology comes from the contracts with `topologyFromContracts`.
- The transaction ports (`TransactionManager`, `UnitOfWork`) and the idempotency port (`IdempotencyStore`) live in `@platform/kernel`, so `messaging` and `internal-api` use the transaction without depending on `@platform/persistence`.
- The PostgreSQL adapters for other libraries' ports live in `backend/libs/platform/adapters/postgres` (`@platform/adapters-postgres`): `TypeOrmOutboxStore` writes the outbox in the same transaction as the business change and claims it with `FOR UPDATE SKIP LOCKED`, a lease with fencing and FIFO order per group; `TypeOrmProcessedMessageStore` stores consumer idempotency in `processed_messages`; `TypeOrmIdempotencyStore` stores the internal API's and `TypeOrmDirectoryStore` the shard directory. Their tables are TypeORM entities and migrations (`platformShardEntities`, `platformCatalogEntities` and their migrations); the saga log keeps its own in `backend/apps/sagas`, which only the sagas service applies.

## Front: shells and microfrontends

`front/` gathers the whole client in a Flutter pub workspace. Two shells, `web` and `mobile`, compose the same microfrontends: a domain is written once and shows up on both platforms. Nx orchestrates the workspace with its own plugin `front/tools/nx-plugin/index.cjs`.

| Piece                    | What it is                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `front/apps/web`         | Web shell (`web_shell`). `WebShell` registers the microfrontends, creates the `ShellRuntime` and builds the router with `ShellRouterFactory`, with a step-up page at `/step-up` |
| `front/apps/mobile`      | Shell for iOS and Android (`mobile_shell`), with its registry, its router and deep links                                                                                        |
| `front/microfrontends/*` | One package per domain (`mf_<domain>`) with its manifest, screens, data and texts                                                                                               |
| `front/packages/*`       | Pieces shared by the shells and the microfrontends                                                                                                                              |

| Microfrontend   | Web | Mobile | Content                                              |
| --------------- | --- | ------ | ---------------------------------------------------- |
| `account`       | Yes | Yes    | Overview, sessions, devices, security and agreements |
| `tasks`         | Yes | Yes    | Sample CRUD                                          |
| `notifications` | Yes | Yes    | Inbox and preferences                                |
| `assistant`     | Yes | Yes    | Conversation list and chat with the AI assistant     |
| `reports`       | Yes | Yes    | Report runs and their results                        |
| `billing`       | Yes | No     | Plan, invoices and invoice detail                    |
| `webhooks`      | Yes | Yes    | Outgoing endpoints, their secrets and deliveries     |
| `backoffice`    | Yes | No     | Tenants, sagas and DLQ                               |
| `verifier`      | No  | Yes    | Verification on the registered device                |

Each shell registers only the microfrontends that declare its platform in the manifest (`platforms`).

**Microfrontend contract**

Each microfrontend exports a `MicrofrontendManifest` from `shell_core` and follows the contract in. This is the one for `tasks`, trimmed:

```dart
final MicrofrontendManifest tasksManifest = MicrofrontendManifest(
  id: tasksId,
  platforms: {AppPlatform.web, AppPlatform.mobile},
  access: TasksAccess.read,
  modes: const {ShellMode.demo},
  menu: const [
    MenuEntry(
      label: tasksMenuLabel,
      path: TasksPaths.list,
      order: 20,
      icon: Icons.check_circle_outline,
      selectedIcon: Icons.check_circle,
    ),
  ],
  deepLinks: _deepLink,
  screens: [
    ScreenRoute.deferred(
      TasksPaths.list,
      library: screens.loadLibrary,
      build: (scope, params) => screens.TasksScreens.list(scope),
      routes: [
        // `new` route and `:id` route with its `edit` child, trimmed.
        ScreenRoute.deferred(
          ':${TasksPaths.idParam}',
          library: screens.loadLibrary,
          build: (scope, params) => screens.TasksScreens.detail(
            scope,
            taskId: params.require(TasksPaths.idParam),
          ),
        ),
      ],
    ),
  ],
);
```

- **Screens:** `screens: [ScreenRoute.deferred(path, library: ..., build: (scope, params) => ...)]`. `library` is the `loadLibrary` of the deferred import and `build` receives the `MicrofrontendScope` and the `params`, which merge query and path (path wins). `TasksScreens` is a static class that builds each screen with its repository and with `DeferredLocalizations`. Subroutes go in `routes` and are protected with `access`.
- **Identity:** `ShellRuntime.identityEpoch` goes up with every change of user or tenant. `ShellRouterFactory` wraps each page in a `KeyedSubtree` with that value and the screen is rebuilt from scratch for the new identity.
- **Lifecycle:** `lifecycleFactory` creates one instance per activation. Events are sent with `ShellContext.emit` and listened to with `ShellContext.listen`; when the identity rotates, the context is cancelled.
- **Resources:** repositories implement `ScopedResource` and the scope closes them.
- **Access:** `AccessRule.mfa(maxAge)` requires a recent second factor. Actions are protected with `AccessGate` or `context.can(rule)`.
- **Layout:** each screen owns its single top bar with `AppPage` from `ui`. The shell uses `ShellChrome`.
- **States and errors:** each screen has a controller (`ChangeNotifier`) tested without widgets. Loading is composed by an `AsyncLoader` and actions by an `ActionRunner`; the screen is a `StatelessWidget` that creates the controller with `ControllerBuilder`. An action's errors are shown with `showActionResult`.

All eight manifests use `screens:`, and `notifications` creates its lifecycle with `lifecycleFactory`. The previous APIs (`routes:`, `lifecycle:`, `ShellContext.eventBus` and `AdaptiveScaffold.compactActions`) were removed.

**Deferred loading**

The manifest is imported eagerly: the shell reads it at startup to build routes, menu and visibility. Screens, data and texts live behind `deferred as` and are downloaded when someone navigates to them. `DeferredLibraryLoader` from `shell_core` loads each library once per instance and shows the page while it waits. This way the web app of a client without backoffice access never runs its code.

`front/tools/check_deferred_chunks.dart` checks this after `flutter build web --release --source-maps`, from `front/apps/web`. It fails if:

1. `main.dart.js.map` lists sources from `microfrontends/*/lib/src/{data,screens,l10n}`.
2. Any backoffice ARB text of 12 characters or more appears in `main.dart.js`.

The `notifications` lifecycle ships in the initial bundle with the manifest, so it loads `src/data` with `deferred as` through a bridge (`lifecycle/unread_counts.dart`). On the VM, tests load the manifests' deferred libraries once in `setUpAll` with `DeferredLibrariesPreloader` from the `test_utils` package.

**Rules**

- Microfrontends depend only on `front/packages` and never on each other. They communicate through shell events and routes.
- Adaptive screens: the `ui` widgets adjust to large and small screens. A screen with its own version per platform is declared with `PlatformScreen`.
- Visibility by permissions, plan and feature flag with the enums generated from the backend. The interface hides what the user cannot use; the API is the authority.
- Nothing in `front/` imports backend libraries; it only uses what is generated in `front/packages/contracts`.
- What is shared between screens of a microfrontend lives in its `lib/src/shared/{enums,constants,types,utils}`.

**Shared packages** (`front/packages`)

| Package      | What it contains                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shell_host` | What both shells have in common: startup, session, login, step-up, access denied page and demo mode                                                                                                                                                                                                                                                         |
| `shell_core` | `MicrofrontendManifest`, `ScreenRoute` with `ScreenRoute.deferred`, registry, `ShellRuntime`, `ShellContext`, `ShellNavigator` and `ShellRouterFactory` (router), `DeferredLibraryLoader`, `RepositoryBinding`, `DemoBehavior`, `DeferredLocalizations` with `showLocalizedDialog` and access rules                                                         |
| `api`        | `ApiClient` with an injectable `HttpTransport`: validates the request against the contract before calling and decodes responses and errors                                                                                                                                                                                                                  |
| `contracts`  | `lib/src/core` written by hand and `lib/src/<service>` generated by `contracts_gen` from `backend/libs/contracts`                                                                                                                                                                                                                                           |
| `utils`      | `Clock` and `systemClock`, the only place with `DateTime.now()`; pure functions over the `contracts` types: amounts, dates and field errors                                                                                                                                                                                                                 |
| `auth`       | Session ports, models and `SessionManager`                                                                                                                                                                                                                                                                                                                  |
| `ui`         | Adaptive widgets, `AsyncValue`, `AsyncLoader`, `ActionRunner`, `ControllerBuilder`, `StatusColors` (`context.statusColors`), layout (`AppPage`, `ShellChrome`, `PlatformScreen`, `ContentColumn`) and theme                                                                                                                                                 |
| `test_utils` | `TestApp`, `SessionBuilder`, `ProblemFixtures`, `TestScope`, `FakeClock`, `ScriptedTransport` with `ScriptedApi`, `DeferredLibrariesPreloader`, `expectAccessible`, `pumpAtWidths` and `pumpAtTextScale`, the shells' shared scenarios and the `auth` test doubles. Only in `dev_dependencies`. What a single package's tests use goes in its `test/utils/` |
| `tokens`     | Design colors and scales in Dart                                                                                                                                                                                                                                                                                                                            |
| `i18n`       | Texts in Spanish and English (ARB), including the error catalog messages, and `ErrorPresenter` with `ErrorDetails` to describe an error                                                                                                                                                                                                                     |

**Creating a new microfrontend**

`dart run front/tools/new_microfrontend.dart reports --menu "Reportes"` creates `front/microfrontends/reports` with its manifest, its deferred screens, its demo repository and its tests, and adds the member to `front/pubspec.yaml`. It prints the lines each app needs. The manual steps and the list of what gets written are in the [front-new-microfrontend skill](../.claude/skills/front-new-microfrontend/SKILL.md).

**Real data.** Each business microfrontend (tasks, notifications, billing and reports) declares `RepositoryBinding(demo:, live:)`: in demo it uses its in-memory fake and in live an `Api<Name>Repository` on top of `ApiClient` and the generated routes, which validates each request against the contract. The contract enums are re-exported from the microfrontend's `shared/enums`. Live notifications and the unread count arrive through `SseNotificationsStream`, which reads `GET /v1/notifications/stream` with the session token and resumes with `Last-Event-ID` without losing or repeating notices. On `PLATFORM.SHARDING.WRONG_REGION`, `ApiClient` repeats the request once at `details.apiBaseUrl` and keeps that base. Tests use `ScriptedTransport` from `test_utils` and need no backend.

**Deployment.** The `cloudfront-waf` module creates the S3 bucket and the CloudFront distribution for the web app.

## Platform agnostic

Each external capability is a port in the platform library that uses it (for example `CachePort` in `@platform/cache` or `RateLimiter` in `@platform/rate-limit`), with one adapter per provider in `backend/libs/platform/adapters/<provider>` (today `aws`, `postgres` and `valkey`). Business code talks to the port; each service's module picks the adapter by configuration. Changing clouds means writing new adapters and different Terraform.

| Capability                 | Port                                            | AWS adapter                                                  | Local adapter and alternatives                                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Topics (pub/sub)           | `MessageBus`, `EnvelopePublisher`               | SNS and SQS                                                  | The emulator's SNS and SQS; not built: Kafka, RabbitMQ, Pub/Sub        |
| Files                      | `FileStorage`                                   | S3                                                           | In memory with served links; not built: local file system, MinIO       |
| Scheduled jobs             | `ScheduledJob`, `JobLock`                       | `@platform/scheduling` in the Fargate worker, lock in Valkey | The same in any process                                                |
| Cache and short-lived data | `CachePort`, `RateLimiter`, `JobLock`           | ElastiCache Serverless for Valkey (cluster protocol)         | Valkey in Docker; in memory in `local`                                 |
| Email                      | `EmailSender`                                   | SES                                                          | SES of the emulator; in memory                                         |
| Push                       | `PushSender`                                    | APNs, FCM and Web Push directly (`providers`)                | In memory; `none` until the provider accounts exist                    |
| Secrets                    | `SecretSource`                                  | Secrets Manager                                              | Environment variables                                                  |
| Feature flags              | `FlagStore`, `FlagEvaluator`, OpenFeature       | Rules from `FEATURE_FLAGS`                                   | In memory; `feature_flags` in the catalog behind the cache             |
| Real time                  | `RealtimePublisher`                             | Socket.IO and SSE in NestJS on Fargate                       | The same gateways locally or on Kubernetes                             |
| Signatures and encryption  | `TokenSigner`, `KeyManagement`                  | KMS (`KmsTokenSigner`, `KmsKeyManagement`)                   | `LocalTokenSigner`, `LocalKeyManagement` with `KEYS_LOCAL_ROOT_KEY`    |
| Compute entry point        | `entrypoints/http.ts`, `lambda.ts`, `worker.ts` | Lambda, Fargate                                              | Any container                                                          |
| Observability              | OpenTelemetry                                   | Direct OTLP/HTTP export to OpenObserve on Fargate            | OpenObserve and a Collector in containers; any OTel-compatible backend |

The messaging topology, the jobs and the buckets are declared in code in an abstract way (topic, queue, job). The AWS Terraform reads those declarations; another provider would have its own module reading the same ones.

**Agnostic entry points**

Endpoints, event handlers, jobs, internal RPCs and real-time messages are written once with platform decorators (`@Endpoint`, `@Subscribe`, `@ScheduledJob`, `@InternalHandler`, `@RealtimeHandler`) and call use cases. An entry adapter translates each runtime into those declarations.

| Runtime                      | Entry adapter                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| Lambda with HTTP API Gateway | `lambda.ts` turns the event into a NestJS request                                         |
| Lambda with SQS              | Turns the batch into messages for `@Subscribe` and reports partial failures               |
| Real-time container          | NestJS `@WebSocketGateway` (Socket.IO) and `@Sse()` call `@RealtimeHandler`               |
| Fargate, Kubernetes or local | `entrypoints/http.ts` and `worker.ts`: HTTP server, long polling consumers, cron and `ws` |

Changing runtime means changing the entry adapter. Controllers, handlers and use cases stay the same.

## Identifiers, traceability and observability

**UUIDv7 identifiers**

- Every identifier is a UUIDv7: users, tenants, sessions, devices, events, sagas, jobs, files, invoices and the `traceId` itself.
- The app generates the ID with `UuidV7IdGenerator` (on `node:crypto`, port `IdGenerator`), so the entity has an identity before it is persisted. The column is `uuid` and it is the primary key.
- UUIDv7 values sort by time: Postgres indexes grow in order and serve as a pagination cursor (`?after=<id>`).
- Secrets use 256 random bits from `crypto.randomBytes`: refresh tokens, `mfaToken`, OTP, reset tokens and API keys.
- A UUIDv7 reveals its creation date to the millisecond. This is taken into account for public IDs where that date is sensitive.

**Traceability**

- The `traceId` is a UUIDv7 generated on entering the system. Its 128 bits without hyphens form a valid W3C trace-id inside `traceparent`, compatible with OpenTelemetry and X-Ray.
- It travels in HTTP headers, in each message's attributes, in saga steps, in auditing and as a comment on every SQL statement.
- The response returns `x-trace-id` so support can find the case in seconds.
- If an external client sends its own `traceparent`, it is stored as `externalTraceId`.

**Observability with OpenTelemetry**

OpenTelemetry (OTel) is the open instrumentation standard: it produces logs, traces and metrics linked by the same `traceId` and sends them to any backend. The backend is the tool where they are queried, in the style of Datadog.

- Automatic instrumentation of HTTP, NestJS, `pg`, the Valkey client, the AWS SDK and `fetch`. Custom spans in use cases, saga steps, message handlers and jobs.
- Logs: the `LoggerPort` writes JSON with `trace_id` and `span_id` and exports it as OTel logs, so each log opens its full trace. Fields such as `password`, `token` and `authorization` are hidden automatically, and HTTP and `fetch` spans carry no query string.
- Metrics: latency per endpoint, errors per code, queue depth and age, retries, stalled sagas, cache hits and usage per tenant.
- In AWS each process exports OTLP/HTTP straight to OpenObserve, in Fargate and Lambda, with no Collector; a Lambda function flushes before each invocation returns. OpenObserve admits only the VPC, and operators reach its console through ECS Exec with SSM port forwarding. Locally an OpenTelemetry Collector inside `docker-compose` receives everything and forwards it.
- Alarms: CloudWatch alarms per service (API 5xx rate and p99 latency, sagas awaiting intervention) and per environment (DLQs, queue age, RDS and Valkey) notify the alarm topic. What CloudWatch cannot read from OpenObserve, the processes count as embedded metric lines on stdout ([runbook](#run-the-services)).

A single tool gathers logs, metrics, traces, dashboards and alerts in every environment: **OpenObserve**.

| Tool        | What it is                                                                                                                    | Use                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| OpenObserve | Open source and OTel native; logs, metrics, traces, dashboards and alerts in one interface; runs in a single Docker container | Every environment: a container locally and a Fargate task with S3 storage on AWS |
| SigNoz      | Open source with more complete APM views; runs with Docker Compose on ClickHouse                                              | Alternative if deeper trace analysis is needed                                   |

**Log volume control**

| Control                                        | Use                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `LOG_LEVEL` (`debug`, `info`, `warn`, `error`) | Global level; in Lambda it also feeds `logging_config.application_log_level`               |
| `LOG_SAMPLE_RATE`                              | Percentage of requests that log at debug (example: 0.01)                                   |
| `LOG_DEBUG_CONTEXTS`                           | Debug only for specific modules (example: `auth,reports`)                                  |
| Feature flag `log-level`                       | Its `variant` sets the level of the service or of the tenants it names, without a redeploy |

In AWS traces use head sampling per environment (`OTEL_TRACES_SAMPLER_ARG`: 1.0 in dev, 0.2 in staging, 0.05 in prod); the local Collector keeps every trace with an error and a percentage of the rest. Retention is 14 days in dev and 30 in prod.

## Errors

Each error has a unique, readable code in the form `SERVICE.SUBMODULE.ERROR`. The client reacts to the code; the message is only for people and does not include input values.

**Codes as enums**

Codes are declared as enums, never as loose literals:

- Each library in `backend/libs/platform` declares its codes in its own enum, with the `PLATFORM.` prefix (for example `SagaErrorCode.UncertainOutcome = 'PLATFORM.SAGA.UNCERTAIN_OUTCOME'`) and its catalog with `defineErrorCatalog`. A code with internal audience never reaches the client: `toProblemDetails` responds `PLATFORM.INTERNAL.UNEXPECTED` with its `traceId`.
- `@contracts/platform` keeps in `PlatformErrorCode` only the public, cross-cutting codes, the ones the client sees and the front translates.
- Each service declares its own in its contracts package, like `IdentityErrorCode` in `backend/libs/contracts/identity/src/enums`.

`PlatformError` from `@platform/kernel` is the base of every error: it carries `code`, `retryable` and `details`. `DomainError` extends it for business rules and is not retryable by default. `ErrorCode.PATTERN` and `ErrorCode.isValid` validate the code format, and `PlatformError.is` recognizes a platform error.

**Catalogs**

`defineErrorCatalog` from `@contracts/platform` creates one entry for each enum value, with `httpStatus`, `retryable`, `audience` (`public` or `internal`), `description` and `messageKey`. `messageKey` is derived from the code with the same rule as the front: `PLATFORM.AUTH.FORBIDDEN` gives `error_platform_auth_forbidden`.

- `platformErrorCatalog` covers only the public, cross-cutting platform codes. Its test fails if a code repeats, if it does not match the format or if it declares an internal one. Each library in `backend/libs/platform` has its own catalog for its codes, and the service composes them with `ErrorCatalog.register`.
- `identityErrorCatalog` covers the identity codes.
- Public codes reach the front generated, with their `messageKey`. A test in `front/packages/contracts` requires the Spanish and English message for each one in the ARB files of `front/packages/i18n`. Internal ones never reach the client.

**Failure classification**

`FailureKind` lives in `@platform/kernel` and `FailureClassifier` in `@platform/primitives`. They are shared by resilience, cache, messaging, sharding, internal-api and saga:

| `FailureKind`       | Meaning                                                             |
| ------------------- | ------------------------------------------------------------------- |
| `Transient`         | Retrying the same RPC may work                                      |
| `Permanent`         | Repeating it gives the same result: business rule, 4xx, nonexistent |
| `ProtocolViolation` | Broken contract or implementation failure; never retried            |
| `Timeout`           | Time ran out; the effect may or may not have been applied           |
| `Cancelled`         | The caller aborted; the effect may or may not have been applied     |

`FailureClassifier.classify` walks the error and up to three levels of `cause`, and uses the first explicit signal, in this order:

1. A `failureKind` property. It is how each adapter translates its provider's errors (Postgres, AWS, Valkey), and the one declared by `DomainError` and the platform errors.
2. `name` equal to `AbortError` (cancelled) or `TimeoutError` (timed out).
3. `retryable: true`, like that of a retryable `PlatformError`.
4. A network code from Node or from its `fetch` (undici).
5. An HTTP status: 408, 425, 429, 502, 503 and 504 are transient; the rest of 4xx and 5xx, permanent.

Without a signal, a `TypeError`, `ReferenceError`, `SyntaxError`, `RangeError` or `ZodError` is a protocol violation, and anything else is permanent. The unknown is not retried.

`RpcOutcome.fromError` translates that class into the result of an RPC between processes: a `DomainError` is `business-error`; `Transient`, `transient-failure`; `Timeout` and `Cancelled`, `uncertain`; the rest, `protocol-violation`.

**HTTP response** in RFC 9457 format (Problem Details). `toProblemDetails` from `@contracts/platform` builds the response from a catalog entry:

```json
{
  "type": "https://docs.<domain>/errors/IDENTITY.MFA.CODE_EXPIRED",
  "title": "The code expired",
  "status": 400,
  "code": "IDENTITY.MFA.CODE_EXPIRED",
  "detail": "Request a new code.",
  "traceId": "0193f1c2-...",
  "errors": [{ "field": "code", "code": "PLATFORM.VALIDATION.REQUIRED" }]
}
```

Field errors use the `PLATFORM.VALIDATION.*` codes and dotted paths (`items.0.name`), the same on the server and the client.

**Rules**

- Use cases only throw domain errors.
- Each internal RPC declares the codes it can return. The client treats an undeclared code as a protocol violation.
- The global HTTP filter is `ProblemDetailsFilter` from `@platform/http`: it translates errors with the catalog and responds `PLATFORM.INTERNAL.UNEXPECTED` with its `traceId` and no internal details on an unexpected error.

## Endpoints

A single decorator, `@Endpoint`, takes the route from the contract and brings together authentication, authorization, MFA, rate limit, version and deprecation. The method, the path, the schemas, the error codes and the access come from the `RouteDefinition` in `@contracts/<service>`, so the server cannot diverge from the contract the front consumes (decision 3 of the F4 design).

```ts
@Resource(IdentityResource.Sessions)
export class SessionsController {
  constructor(
    private readonly runner: UseCaseRunner,
    private readonly refresh: RefreshSession,
  ) {}

  @Endpoint(RefreshSessionRoute, {
    rateLimit: RateLimitTier.Auth,
    sessionCookie: SessionCookieMode.Rotate,
  })
  refresh(
    @Input() input: RouteRequest<typeof RefreshSessionRoute>,
    @Exchange() http: HttpExchange,
  ) {
    return this.runner.run(this.refresh, { ...input, client: http.client });
  }
}
```

`@Endpoint` fails at startup if a public route declares `auth`, if a path is registered twice or if the service contract has a route without a handler.

**Pipeline of each request**

1. Middleware: `traceId` and request context with `AsyncLocalStorage` (`RequestContextStore`), security headers and the `Origin` policy, which sets the web or native channel.
2. Guard: authentication (JWT or API key), tenant, rate limit, access and the version's sunset date.
3. Interceptors: context with tenant and actor, timeout, `Api-Version`, deprecation headers and session cookie.
4. Pipe: validates the input against the route's zod schema (`PLATFORM.VALIDATION.INVALID_INPUT` with per-field errors).
5. Filter: errors in RFC 9457 format.

Use cases run inside a `UseCaseRunner` with chainable behaviors (transaction, auditing, metrics, retries). Those behaviors apply the same whether the use case is invoked over HTTP, through the internal API, from a queue or over WebSocket.

The database connection is defined in the module and stays outside the endpoint: `PersistenceModule.forFeature({ entities: [TaskEntity] })`; the repository base decides the shard key.

**Access matrix.** CI generates the list of every endpoint with its authentication and permissions. A public endpoint shows up flagged and requires approval in the PR.

**Versioning**

- **Major version in the URL** (`/v1`, `/v2`) for complete redesigns, with NestJS's native versioning.
- **Per-request version within the major**: the client sends `Api-Version: 2026-11-01` (if omitted, the version pinned to its API key or tenant is used). Business logic lives only once in the current version. While there is a single version there is no transformer class; the first contract change that needs one adds it, to convert the old request to the current one and the current response to the old format. When a version really changes behavior, `@Endpoint({ versions: { [ApiVersion.V2026_06]: LegacyCreateTask } })` resolves a different use case through dependency injection. This keeps business code free of per-version conditionals.

**Idempotency keys**

- A route that changes data declares `@Endpoint(route, { idempotencyKey: IdempotencyKeyPolicy.Required })` (or `Optional`). The client sends `Idempotency-Key`: one value of 1 to 255 visible ASCII characters.
- `IdempotencyInterceptor` claims the key in the kernel's `IdempotencyStore`, scoped to the route, the tenant and the actor, with a fingerprint of the path parameters, the query and the body. The first successful response is stored after the contract output check and replayed, with the route's success status, to every retry with the same key. A failed run frees the key so the client can retry.
- The same key with another request answers `422 PLATFORM.HTTP.IDEMPOTENCY_KEY_REUSE`; a retry while the first run is still going answers `409 PLATFORM.HTTP.IDEMPOTENCY_IN_PROGRESS` with `Retry-After`; a required key that is missing answers `400 PLATFORM.HTTP.IDEMPOTENCY_KEY_MISSING`.
- The store is `TypeOrmIdempotencyStore` on the tenant's shard (in memory locally); `IdempotencyKeyRetentionJob` deletes responses older than 24 hours. The response is stored after the use case commits, as the internal API does with handlers that open their own transactions: a crash between the commit and the store lets a retry run again once the lease expires.
- Startup errors keep it safe: not on public routes (no actor to scope the key), not on `GET`, and not with a session cookie (the stored body would hold the token).

**Deprecation**

- `@Endpoint({ deprecated: { since, sunset, replacement } })` adds the `Deprecation`, `Sunset` and `Link` headers.
- Usage is measured per version, tenant and API key, and `notifications` warns those who use it 90, 30 and 7 days before the sunset.
- After the `sunset`, the endpoint responds `410` with `PLATFORM.API.VERSION_SUNSET`.

**Generated documentation**

- OpenAPI generated from `contract.json`, without `@nestjs/swagger` (decision 4 of the F4 design), with a Scalar UI.
- AsyncAPI for events and queues, generated from the topology and the contracts.
- A portal that brings together every service, the error catalog and the access matrix. In prod it sits behind authentication.
- The front receives the contracts generated in Dart (`front/packages/contracts`) and calls the API with `ApiClient`.

## Persistence

TypeORM is the ORM, and `backend/libs/platform/persistence` wraps it and adds what is specific to the platform: picking the logical shard, reaching the physical instance, keeping a transaction on a single shard, reading from the replica and migrating every database. The domain sees only repository ports. The service writes entities, mappers, repositories and migrations, and routing is transparent: the entry sets the tenant once and the repository base routes each query by itself. The details are in the persistence design.

```ts
@Module({
  imports: [PersistenceModule.forFeature({ entities: [UserEntity] })],
  providers: [
    UserMapper,
    { provide: UserRepository, useClass: TypeOrmUserRepository },
  ],
})
export class UsersModule {}

export class TypeOrmUserRepository
  extends UserShardRepository
  implements UserRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async findById(userId: string): Promise<User | undefined> {
    const entity = await this.read((manager) =>
      manager.findOneBy(UserEntity, { id: userId }),
    );
    return entity === null ? undefined : UserMapper.toDomain(entity);
  }
}

// The use case names the user; the repository routes to the shard of their home tenant.
const user = await this.users.forUser(ref).findById(ref.userId);
```

User data has no tenant column, so its repositories extend `UserShardRepository` and are always reached through `forUser(ref)`; without a user they fail with `PLATFORM.PERSISTENCE.USER_REQUIRED`. Tenant tables extend `TenantIsolatedRepository` instead: each query filters by `this.tenantId()`, the tenant of the request context the entry opened or the one `forTenant(tenantId)` pinned, and RLS fails closed without it. Catalog indexes inject `CatalogDataSource` and go through its `read`, on the primary, and `write`, in a transaction of its own.

**Pieces of `@platform/persistence`**

| Class                       | Responsibility                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ShardDataSources`          | One TypeORM `DataSource` per physical database (instance plus logical shard), with primary and replicas. It creates them on first use and closes the old one when a shard changes instance |
| `CatalogDataSource`         | The catalog's `DataSource`                                                                                                                                                                 |
| `ShardTarget`               | What a query routes by: a tenant, or a user (`UserRef`) whose home tenant picks the shard group                                                                                            |
| `ShardResolver`             | Resolves a `ShardTarget` through `ShardRouter` to the shard's `DataSource`. It reads no context; a write waits for its tenant's gate                                                       |
| `TypeOrmTransactionManager` | Implements the `TransactionManager` port from `@platform/kernel`. A transaction binds to the shard of its first statement, runs the `afterCommit` hooks and refuses a second shard         |
| `EntityManagerProvider`     | `run({ target, intent }, fn)`: the current transaction's `EntityManager` or, outside one, the replica's. `this.readPrimary(fn)` forces the primary                                         |
| `TenantIsolatedRepository`  | Base of tenant repositories: the context tenant or the `forTenant` pin, `app.tenant_id` set in every transaction for RLS, replica reads, audited writes and the keyset page `pageOwned`    |
| `UserErasureCycle`          | A service's erase, restore and purge of a user over its `UserErasures` marks: one mark per user, the purge after the grace period                                                          |
| `TimestampColumn`           | `required(name)` and `optional(name)` declare a `timestamptz` column read and written as `Date`                                                                                            |
| `UserShardRepository`       | Base of user repositories: the `forUser` pin routes to the shard of the user's home tenant                                                                                                 |
| `CatalogDataSource`         | The service catalog. Indexes go through `read`, on the primary, and `write`, in a transaction of its own; nothing outside the platform opens a query runner                                |
| `TenantFanOut`              | Runs a job's items each in its own tenant, with an abort check and each failed item logged and reported                                                                                    |
| `RepositoryKit`             | What a repository needs besides its mapper: the module's declaration, the manager provider, the optimistic writer and the context. `forFeature` builds it                                  |
| `PersistenceFeature`        | The entities a module registers on the shards. `forFeature` creates it                                                                                                                     |
| `OptimisticWriter`          | `UPDATE` that only applies if the version is still current. If no row changes it throws `OptimisticLockError`                                                                              |
| `ShardLister`               | Port that lists the service's logical shards with their instance. The directory implements it and `forRoot` requires it                                                                    |
| `MigrationGenerator`        | Generates a migration by comparing the entities with a temporary database to which the existing migrations are applied                                                                     |
| `AcrossShards`              | Walks several shards for reports and maintenance, with a deadline and bounded concurrency. `rows` and `total` read its result                                                              |
| `KeyedDatabaseSet`          | A database set routed by a key that is not a tenant (a saga id): `place`, `read`, `write` and `everyShard`, with each key's route in the catalog's `shard_keys`                            |
| `ShardedMigrationRunner`    | Runs the migrations of each logical shard and of the catalog, each one under `pg_advisory_lock`                                                                                            |
| `PersistenceModule`         | `forRoot(config)` sets everything up with defaults, and `forFeature({ entities })` registers a module's entities and repository kit                                                        |

**Entities and migrations**

- The base entities (`AuditedEntity`, `VersionedEntity`) come with a uuid `id`, auditing, version and soft delete in `timestamptz`. The `id` is a UUIDv7 generated by the app.
- Each module's shard key is declared in `forFeature`, not in decorators on the entity.
- Each service keeps its migrations in `migrations/shard` and `migrations/catalog`. The library provides `pnpm nx run platform-persistence:migration-generate --name=<Name> --definition=<module> --out=<folder>`, which generates the migration by comparing the entities with a temporary database. Each service will have its own target on top of that CLI. `migration-run` and `migration-revert` use the same `DataSource` objects; `migration-revert` is for local work only, and no down migration runs in a deploy. `synchronize` is always off.
- The platform tables (outbox, processed messages, idempotency, shard directory and saga log) bring their entities and migrations from `@platform/adapters-postgres`.

**Current code.** Persistence and the platform tables run on TypeORM; the old `pg` code is gone.

**Partitioning**

- It is declared in the migration, by range, list or hash.
- Since the UUIDv7 contains the date, tables are partitioned by range of the `id` itself and the primary key remains just `id`.
- The migration creates the first partitions, and a scheduled job creates future ones and archives expired ones.
- In development, the layer warns when a query on a partitioned table omits the partition key.

**Sharding**: routing each query to the right shard is detailed in [Sharding and data routing](#sharding-and-data-routing).

**Query cache with Valkey**

- Cache-aside in the layer, enabled per repository or per module, with a short TTL (2 to 10 seconds) and random jitter.
- Invalidation by version: each tenant and entity has a counter that is part of the key. A write increments it and the previous keys become stale instantly.
- Single-flight: on an expired key, a single request queries the database and the rest wait for its result.
- Reads inside a transaction go straight to the database.

**Change auditing**

- `@Audited({ exclude: ['passwordHash'] })` on the entity generates, in the migration, a trigger that writes to `audit_log`.
- The layer runs `set_config('app.actor_id' | 'app.tenant_id' | 'app.trace_id', …, true)` in every transaction. That way the trigger knows who made the change, even in bulk updates or manual SQL.
- Each record stores table, id, operation, values before and after (only changed fields), actor, tenant, `traceId` and date.
- `audit_log` is partitioned by month, only allows inserts and has configurable retention.
- The backoffice shows the history of any record.

## Sharding and data routing

Each query reaches its shard without the business code asking for it: the entry sets the tenant in the request context, the repository base turns it into a `ShardTarget`, the router resolves the shard and the layer picks primary or replica. The template starts with one shard and grows to N with the same code.

| Concept           | What it is                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Logical shard     | A PostgreSQL database with the service's complete schema. Several logical shards live together on one physical instance                                                         |
| Physical instance | An RDS server with its RDS Proxy and its replicas; it hosts one or more logical shards                                                                                          |
| Shard group       | The logical shards assigned to a tenant within its region: one for a small tenant, several for a large one                                                                      |
| Shard key         | The value that picks the shard within the group. Each service or entity declares its own according to how its data is queried                                                   |
| Region            | Country or region where the tenant's information lives, chosen by the tenant                                                                                                    |
| Catalog           | One database per service and region (`<service>_catalog`) with its tenant → region → group directory and logical shard → instance map; identity's also holds the global indexes |

The routing chain is **tenant → region → shard group → logical shard → physical instance**. Tenants and shards are independent: growing means adding logical shards to a group or moving logical shards to new instances, without touching tenants one by one.

**Declaration in code**

The repository base decides the key kind; no decorator or registry declares it.

| Base                       | Target                                                                   | Examples                                  |
| -------------------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| `TenantIsolatedRepository` | The context tenant, or `forTenant(tenantId)` for another tenant          | tasks, billing, reports, identity tenants |
| `UserShardRepository`      | `forUser(ref)` always: the user's home tenant group, hashed by the user  | identity, preferences, notification inbox |
| `CatalogDataSource`        | The service catalog, through `read` and `write`                          | identity's email and slug indexes         |
| `KeyedDatabaseSet`         | A key of its own, such as a saga id, placed once and routed from then on | the saga log                              |

```ts
// Own tenant: the context the entry opened.
await this.tasks.save(task);
// Another tenant (identity only).
await this.tenants.forTenant(command.tenantId).findById(command.tenantId);
// A user.
await this.sessions.forUser(ref).revokeAll(ref.userId);
```

For a user target, the router first locates the group of the user's home tenant and then picks the logical shard with consistent hashing over the user. This way a shared tenant with millions of customers is spread across several shards without creating a hot shard.

Data keyed by something that is neither a tenant nor a user, such as the saga log, uses `KeyedDatabaseSet`. Its callers name the key and never a shard. `place(key, fn)` runs the first write of a new key. It puts the key on a shard with the consistent hash ring of `@platform/sharding` over the listed shards and records the route in the catalog's `shard_keys` before it writes, so no record is written where the route does not lead. `read(key, fn)` and `write(key, fn)` reach that shard again from a bounded in-process map, then the route. A key with no route falls back to the same placement. Because of the route, adding shards never moves a key. The shard list is read again at most once a minute, so a new shard takes new keys without a restart. `everyShard` walks the set with `AcrossShards`, and `forget(keys)` drops the routes of deleted keys. No service routes by hand: `guards/no-manual-routing` rejects a hash ring, a router, `ShardResolver`, `ShardDataSources` or a query runner outside the platform libraries and the Nest modules that wire a database set.

**Entries.** HTTP sets the tenant and the actor from the token. A message delivery opens the envelope's tenant and actor. An internal RPC opens the validated `input.tenantId`, else `meta.tenantId`; the metadata tenant is the caller's, so an operator saga can act on the tenant its input names. A saga runs in its instance's tenant. A job runs each per-tenant item with `TenantFanOut.each`. These openers are platform code over `TenantContext`; the lint rule `guards/no-shard-scope` keeps shard scopes out of the services.

**Global indexes.** Queries that arrive without the key use an index in identity's catalog. Login by email queries `identity_lookup`, which stores the HMAC of the email with the `userId`, the region and the shard: routing data, with no personal data in clear text.

**First implementation: identity.** Sharding debuts in `identity` (users, credentials, sessions, devices) with one logical shard per region in production and two locally and in tests. The other services use the same code with a single shard and turn on more when their traffic calls for it, through configuration.

**How a query is routed**

```mermaid
flowchart TD
  E["Entry: HTTP, queue, job or socket sets tenant and key"] --> R["Repository asks for a connection with the context key"]
  R --> SR["ShardRouter resolves the shard (no key: SHARDING.KEY_MISSING)"]
  SR --> M["Memory (TTL 60 s)"] --> V["Valkey"] --> C["Catalog (directory)"]
  SR --> CR["ShardDataSources: shard DataSource"]
  CR --> D{"Inside a transaction or with readPrimary?"}
  D -- no --> RP["Shard replica"]
  D -- yes --> PR["Shard primary"]
  RP --> PG["Shard PostgreSQL: RLS, partitions, RDS Proxy"]
  PR --> PG
```

The directory result is cached on three levels. Inside a transaction, reads go to the primary; outside one, to the replica. Code that needs to read what it just committed without a transaction uses `readPrimary()`, because the next request may land on another process.

Without a tenant in the context or a pin, a tenant repository responds `PLATFORM.PERSISTENCE.TENANT_REQUIRED`, a user repository without `forUser` responds `PLATFORM.PERSISTENCE.USER_REQUIRED` and a platform store responds `PLATFORM.SHARDING.KEY_MISSING`; the query stops. There is never a default shard: an anonymous flow names the configured default tenant.

**Strategies** (`ShardingStrategy` interface, swappable per module)

| Strategy              | How it decides                        | When to use it                                              |
| --------------------- | ------------------------------------- | ----------------------------------------------------------- |
| `Directory` (default) | `tenant → shard` table in the catalog | Moving tenants and giving dedicated shards to large tenants |
| `ConsistentHash`      | Ring with virtual nodes               | Many small keys without a catalog                           |
| `Range`               | Ranges of the key                     | Keys with a natural order, such as dates                    |
| Custom                | Implementation of `ShardingStrategy`  | Specific business rules                                     |

New tenants get a shard through a `ShardPlacementPolicy` during the onboarding saga: the least loaded shard, the tenant's region or a dedicated shard for enterprise plans.

**Queries across shards**, always explicit: `AcrossShards` walks the service's shards in parallel, with a concurrency limit and a per-shard deadline, and indicates when a result arrives partial. It is used in the backoffice, reports and maintenance tasks such as saga recovery.

**Transactions.** A transaction lives inside one shard and binds to it on its first statement: it resolves the target, waits for the write gate, takes the tenant's fence lock, opens `BEGIN` and sets `app.tenant_id` to the target tenant (empty for a user target). A statement for another shard in the same transaction responds `PLATFORM.SHARDING.CROSS_SHARD_TX`; that case is solved with a saga. A transaction that ran no statement commits nothing and still runs its hooks. Platform stores (outbox, processed messages, idempotency, saga log) join the bound transaction.

**Migrations.** Each app's `migrate` binary uses `ShardedMigrationRunner`: it migrates the catalog and each logical shard, each one under `pg_advisory_lock`, so two tasks that start at the same time do not apply the same migration. If a shard fails, the service deployment stops; migrations are expand-only, so the shards already migrated keep serving the old code.

**Moving a tenant without downtime** (`SagaType.MoveTenant`)

1. **Copy**: `sync` rounds copy the tenant's rows to the target, by batches (default) or with logical replication filtered by tenant. The source keeps serving.
2. **Freeze**: `finalize` raises the shard fence and closes the write gate; the last round copies everything committed and verifies counts and checksums per table.
3. **Point**: each of the five services points its own directory to the target with `point` while writes stay closed. `unpoint` undoes it with the group and region the tenant lived in, which identity records in the saga state at the start.
4. **Reopen** (forward-only steps): each service opens writes on the target with `reopen`, then `FinishTenantMove` marks the move as switched.
5. **Cleanup**: `TenantMoveCleanupJob` deletes the source after `TENANT_MOVE_GRACE_DAYS`, never while the source is still routed.
6. **Rollback**: before `reopen`, the saga points every service back with `unpoint` and `abort` reopens the source; after it, another `MoveTenant` back.

**Moving a whole logical shard to another instance** (`migrate move-shard <logical shard> <instance>`)

An operator moves a logical shard of one service with its `migrate` binary, which runs `ShardMover` (`@platform/service`). The target instance is one of `DB_INSTANCES` and already holds an empty database named after the shard.

1. **Check**: the directory (`shard_instances`) names the current instance; if it already names the target, nothing changes.
2. **Migrate the target**: the shard migrations run on the target copy through a pool of its own, so the source pool stays open.
3. **Copy**: a publication of every table but `migrations` (partitioned tables through their root, after the target gets the same partitions) and a subscription on the target copy every row and follow every change, while the source keeps serving. Every table needs a primary key.
4. **Freeze**: once the target trails by less than 1 MiB of WAL, the source database turns read-only (`default_transaction_read_only`) and its client sessions end. Writes fail for the seconds the last changes take.
5. **Drain and verify**: the target receives the source's last WAL position, the sequences are carried over and every table is counted on both copies.
6. **Switch**: the subscription, slot and publication are dropped, and `ShardInstanceRegistry.relocate` points the directory at the target only if it still names the source.

A process that still routes to the source meets the read-only database: `TypeOrmTransactionManager` forgets the shard's cached instance and answers `TenantMigrating` with `retryAfterSeconds`, so the retry reaches the target without waiting for the cache to expire. A move that fails before the switch drops the replication and opens the source again; `migrate abort-shard-move <logical shard> <instance>` does the same for a move whose process died. The frozen source stays until the operator drops it. After a move, `MIGRATE_SHARD_INSTANCES` must name the new instance, or the next migrate run reports the shard as a conflict and keeps the directory as it is.

**Data residency by region**

- Each tenant chooses a country or region when it is created; the directory stores it and the onboarding saga places it in a shard group of that region.
- Each service has its own directory in its own catalog. Identity picks the tenant's region and shard group, and the onboarding saga records it in every service in `TENANT_DIRECTORY_FOLLOWERS` (`@contracts/sagas`) with `<service>.tenant-directory.place.v1` before opening its billing account, with `<service>.tenant-directory.remove.v1` as the reverse; the identity seed does the same with the region's fixed tenants. A group is the one declared in `TENANT_MOVE_TARGETS` or, without it, the shard name without the service prefix.
- Each region deploys its own stack: services, shards, Valkey, queues and file storage. The tenant's data stays in its region.
- Sign-in answers with the tenant's region and its `apiBaseUrl` (for example `co.api.<domain>`). The JWT carries the region (`rgn`) and the client uses that URL. A request that arrives at another region answers 421 `PLATFORM.SHARDING.WRONG_REGION` with `details.apiBaseUrl`, and the client repeats it once there.
- Changing region is a `MoveTenant` between regions.
- F12 deploys one region per environment. What a second region needs (global indexes across regions, cross-region writes, revocation and bus propagation) is decided when it is added.

**Sharding operations as code.** Shards are declared once, in `db_services` of the `data` stack, with the same count for every service, and each service lists them from its catalog. Adding a shard is a PR that the pipeline applies and migrates. Moving a tenant is an operator command (`nx run identity:tenant-move`, [runbook](#move-a-tenant)); the pipeline launches no saga.

**Operation.** Each span carries `db.shard`; there are per-shard metrics (connections, latency, size, tenants) and an imbalance alarm. Locally and in integration tests two shards run, so routing is exercised from day one.

## Vector and hybrid search

PostgreSQL handles semantic search with the pgvector extension, on the same shard and under the same tenant rules as the rest of the data. No separate search engine is needed.

```ts
@Searchable({
  text: [TaskField.Title, TaskField.Description],
  embedding: { fields: [TaskField.Title, TaskField.Description], model: EmbeddingModel.Default },
})
export class TaskEntity { ... }

const results = await this.taskSearch.search({
  query: 'facturas vencidas de proveedores',
  mode: SearchMode.Hybrid,
  filter: { status: TaskStatus.Open },
  limit: 20,
});
```

- **Storage**: one embeddings table per searchable entity (`entity_id`, `tenant_id`, model, model version, vector, `content_hash`), on the tenant's shard, with an HNSW index.
- **Asynchronous generation**: when the entity is saved, the outbox publishes the change and a consumer computes the embedding with the `EmbeddingProvider` port. The `content_hash` avoids recomputing when the text did not change.
- **Hybrid search**: Postgres full text (`tsvector` with Spanish configuration) and vector similarity, merged with Reciprocal Rank Fusion. Modes `SearchMode.Text`, `Vector` and `Hybrid`.
- **Filters**: RLS by tenant plus the query criteria; pgvector's iterative index scans keep the number of results when the filter is selective.
- **Model change**: each vector stores its model version; a job reindexes in the background and search uses the active version until it completes.
- **Embedding providers**: Voyage AI, Amazon Bedrock or a local model for development and tests, swappable by configuration.
- The AI module uses this same search to retrieve context (RAG).

## AI module

`backend/libs/platform/ai` gives any service AI capabilities with the same rules as the rest of the platform: ports, tenant, permissions and costs. Built: the `LlmProvider` port with `AnthropicLlmProvider` (Claude API through `@anthropic-ai/sdk`) and `ScriptedLlmProvider` for local runs and tests; `AiPrompts`, which runs a versioned `PromptDefinition` and validates its answer with zod; `AiToolLoop`, which runs `AiTool` use cases for the model and stops before a tool that changes data until the user confirms; the `AiUsageRecorder` port that receives each call's tokens; `VoyageEmbeddingProvider`, the real `EmbeddingProvider` of hybrid search; and `AiModule.forRoot({ usage, embeddings })` in `@platform/ai/nest`. `tasks` mounts it for the sample below. The record of each interaction, the redaction of personal data, the prompt evaluations, the OpenTelemetry spans and the bulk jobs on the Batches API are described after the sample.

- `AI_PROVIDER` is `scripted` by default, which answers every call with an empty text, so a service starts locally without a key; `anthropic` requires `ANTHROPIC_API_KEY`. `AI_TIMEOUT` (10 min) and `AI_MAX_RETRIES` (2) go to the SDK client.
- With `embeddings: true` the module provides Voyage AI as the global `EmbeddingProvider`, which `SearchModule` picks up for `SEARCH_MODE=hybrid`. It needs `VOYAGE_API_KEY`; `VOYAGE_MODEL` is `voyage-4` and `VOYAGE_DIMENSIONS` (256) must match the vector column of `search_documents`. Errors are `PLATFORM.AI.*`: only `PROVIDER_UNAVAILABLE` (timeouts, 408, 409, 429, 5xx) is retryable.

**Providers**

| Port                                               | Default adapter                     | Alternatives                                                                              |
| -------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `LlmProvider` (messages, tools, structured output) | Claude API with `@anthropic-ai/sdk` | `ScriptedLlmProvider` for local runs; Claude on Amazon Bedrock (`AnthropicBedrockMantle`) |
| `EmbeddingProvider`                                | Voyage AI                           | Amazon Bedrock; local model                                                               |

Models are chosen by enum, so changing model is configuration: `AiModel.Default` points to `claude-opus-5-5`; `AiModel.Fast` to `claude-haiku-5-5` for bulk classification and extraction.

**Prompts, outputs and tools**

```ts
export class SummarizeTaskPrompt extends PromptDefinition<SummarizeInput, TaskSummary> {
  readonly id = PromptId.SummarizeTask;
  readonly version = 3;
  readonly output = TaskSummarySchema;
  override readonly effort = AiEffort.Medium;

  system(): string { ... }
  render(input: SummarizeInput): string { ... }
}

export class CreateTaskTool extends AiTool<CreateTaskInput> {
  readonly name = 'create_task';
  readonly description = 'Creates a task for the current user';
  readonly input = CreateTaskInputSchema;
  override readonly confirm = true;

  run(context: AiCallContext, input: CreateTaskInput): Promise<string> { ... }
}
```

- Prompts as versioned classes, with their output schema and tests.
- Structured output with the provider's JSON format, validated with zod before reaching the use case.
- An `AiTool` exposes an existing use case as a tool. It runs with the tenant and the user of the conversation, so their permissions apply. A tool with `confirm` stops `AiToolLoop`, which returns the pending call; the caller asks the user and resumes with `confirm(..., approved)`.
- `AiToolLoop` is the platform's own loop over the `LlmProvider` port rather than the SDK's tool runner, so it works on any provider and can stop for confirmation. A bad tool input, an unknown tool or a tool that throws goes back to the model as an error result. The loop sends the model's content back unchanged, so its reasoning between tool calls is kept.
- On `AiModel.Default`, a refusal is retried by the server on the fallback model for its category (`fallbacks: "default"`); a refusal that remains is `PLATFORM.AI.REFUSED`.
- `LlmProvider.stream` passes the model's text to a callback as it is written, with the SDK's message stream on Anthropic; `AiToolLoop.run` and `confirm` take the same callback, so a route can forward the text to the client over SSE. A provider that cannot stream gives the whole text in one piece.

**Sample**: `tasks` answers `POST /v1/assistant/answers` with `AskAssistantUseCase`: `AiToolLoop` with the read-only `find_tasks` tool over `ListTasksUseCase`, so the model sees only the request tenant's tasks; the answer lists the tasks it looked at, with their titles. The server keeps no conversations: a question carries up to 20 earlier exchanges of its conversation (`history`), which `mf_assistant` keeps in memory for the identity's scope and sends oldest first. With `Accept: text/event-stream` the route streams each `AssistantTextDelta` as the model writes it, through `AiToolLoop`'s `onText`, before the answer. A model that does not answer gives `TASKS.ASSISTANT.UNAVAILABLE`, a refusal or the turn limit `TASKS.ASSISTANT.DECLINED`, and a user past their daily tokens `TASKS.ASSISTANT.USER_LIMIT_REACHED`.

**RAG**: context comes from the tenant's hybrid search. Retrieved documents enter the model as data and never as instructions, with citations to their source.

**Costs and limits**

- Each call hands its input, output and cache tokens to the service's `AiUsageRecorder`, by tenant, user, model and purpose (the prompt id and version). The sample assistant's `MeteredAiUsage` counts the input and output tokens as the `ai_tokens` metric through `UsageRecorder`, so they reach billing with the next usage flush; cache tokens are left out, since the provider bills them at a fraction of an input token.
- Quotas per plan with entitlements: `ai_tokens` adds up over the period, so a plan limits it like `api_calls` or prices it per unit.
- Per-user limits: with `AI_USER_TOKENS_PER_DAY` above 0, `AiUserBudget` gives each user of a tenant that many input and output tokens over a sliding 24-hour window of the service's `RateLimiter` (Valkey when deployed, so every instance shares it). A call goes through while the user has tokens left and is charged after it, so the last one may go past the allowance; the next is refused with `PLATFORM.AI.USER_LIMIT_REACHED`, which the assistant answers as `TASKS.ASSISTANT.USER_LIMIT_REACHED` (429, with `retryAfterSeconds`). Calls without a user are not limited.
- Provider prompt caching: stable tools and system prompt go first.
- Bulk work goes through the `LlmBatches` port: `AnthropicLlmBatches` sends the requests to the Message Batches API, which answers within a day at half the price (without the server fallback, which a batch does not take), and `ScriptedLlmBatches` answers at once for local runs. A long job submits, keeps the batch id in its checkpoint and reads the results when the batch ended.

**Security and resilience**

- `RedactingLlmProvider`, on by default in `AiModule` (`redactPersonalData: false` turns it off), replaces emails, phone numbers, card numbers that pass the Luhn check and labelled identity numbers in the conversation with placeholders such as `[EMAIL_1]` before the call, and puts the values back in the answer and the tool inputs, also across streamed pieces. Each call scans the conversation from its start, so a value keeps its placeholder across turns. Names and addresses are not detected.
- If the model refuses a request (`stop_reason: refusal`), the server fallback (`fallbacks: "default"`) is used and the case is recorded.
- Timeout, circuit breaker, bulkhead to respect the provider's rate limit and fallback to another adapter.
- Each call of `AiPrompts` and `AiToolLoop` goes to the service's `AiInteractionLog` when `AiModule` gets one (`interactions`): tenant, user, purpose (prompt id and version), model, the last user text and the answer redacted with `PiiRedactor`, the names of the tools asked for, the stop reason and the tokens. `TypeOrmAiInteractionLog` keeps them in `ai_interactions` (`AiInteractionTables`) under the tenant of the call; `AiInteractionRetentionJob` deletes them after 90 days by default, and the service's user erasure calls `forgetUser`. Both delete across tenants in a maintenance session.

**Observability and quality**

- `TracedLlmProvider` wraps each call in a client span `chat <model>` with the OpenTelemetry GenAI attributes (provider, requested and answering model, finish reason, tokens) and no conversation content; `AiModule` adds it when `Tracing` is available. The Anthropic SDK's own spans nest under it.
- Each prompt can have a `PromptEvalSuite` next to it: cases with an input and a check of the output, and the share that must pass (`minPassRate`). `PromptEvalRunner` runs them through `AiPrompts`, so a broken schema fails its case. A `*.eval.spec.ts` registers the suite with `PromptEvalGate` from `@platform/ai/test-utils`, which skips it unless `AI_EVALS=require`. The CI job `prompt-evals` runs the affected ones against the Claude API when a prompt, its cases or `@platform/ai` change, and passes with a notice when the repository has no `ANTHROPIC_API_KEY` secret.

## Resilience and Bloom filters

`backend/libs/platform/resilience` applies named policies (`PolicyName`) to each outbound adapter. The library provides `PolicyName.Cache` and `PolicyName.Database`, and each service registers its own with `PolicyName.of` and `ResilienceModule.forFeature`. The circuit breaker and the bulkhead are in-house, on the `Clock` port, without external libraries.

```ts
export class VoyageEmbeddingAdapter implements EmbeddingProvider {
  static readonly POLICY = PolicyName.of('voyage');

  constructor(private readonly resilience: ResilienceRegistry) {}

  embed(texts: string[]): Promise<number[][]> {
    return this.resilience.execute(
      VoyageEmbeddingAdapter.POLICY,
      (signal) => this.callVoyage(texts, signal),
      { idempotent: true, dependencyKey: 'voyage' },
    );
  }
}
```

Retries only apply to operations marked as idempotent, and each dependency has its own circuit breaker and bulkhead. `execute` hands the operation an `AbortSignal` per attempt to cancel the work when the timeout or the caller's deadline expires.

| Pattern                                   | What it does                                                                 | Where it is used                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------ |
| Timeout                                   | Cuts off slow calls                                                          | Database, cache, queues, internal API            |
| Retry with exponential backoff and jitter | Retries only transient errors on idempotent operations                       | Database, queues, internal API                   |
| Circuit breaker                           | Stops calling a dependency that is down and tries it again after an interval | Database, cache, Valkey, external APIs           |
| Bulkhead                                  | Limits concurrent calls per dependency                                       | Cache-aside loads; any policy that configures it |
| Fallback                                  | Responds degraded: database instead of cache, local limits instead of Valkey | Cache, rate limiting, Bloom filters, routing     |
| Load shedding                             | Responds 503 with `Retry-After` when load exceeds a threshold                | HTTP gateway and real time                       |

- **Load shedding**: `LoadSheddingMiddleware` in `@platform/http` counts the requests an instance is serving; past `HTTP_MAX_IN_FLIGHT` (1000, `0` turns it off) a new request answers 503 `PLATFORM.RESILIENCE.OVERLOADED` with `Retry-After` (`HTTP_SHED_RETRY_AFTER`, 5 s) and counts in `http.request.shed`. A request stops counting when its response closes. The liveness and readiness probes are never shed, so the load balancer keeps the busy instances. In real time, `RealtimeConnections` refuses a new SSE stream or Socket.IO handshake past `REALTIME_MAX_CONNECTIONS` (10000) with the same 503 code before authenticating, and the client reconnects later, probably to another instance.
- **Valkey failure**: caches, routing, Bloom filters, rate limiting and flags degrade (database reads, local limits, last known value); revocation, replay, lockout and the write gate fail closed with a retryable 503. Valkey is required outside `local`.
- In-house liveness and readiness **health checks**, without `@nestjs/terminus` (F4 design, section 9); an instance without its critical dependencies leaves the load balancer. Valkey is not one of them.
- **Infrastructure**: RDS and Valkey in Multi-AZ with automatic failover in staging and prod.
- Each policy emits metrics and spans (circuit state, retries, rejections).
- **Failure tests**: `ToxiproxyServer` (`@platform/kernel/test-utils`) runs Toxiproxy in a container on the host network, between the code under test and the run's Postgres or Valkey, and makes a link slow, cuts it and brings it back. `postgres-failures.int.spec.ts` checks that a connection slower than `DB_CONNECT_TIMEOUT_MS` is given up, that an outage fails queries as transient and that the pool serves again once the link is back; `valkey-failures.int.spec.ts` checks that a slow reply fails as a timeout, that consecutive failures open the circuit so the next command fails at once, and that health is `Up` again after the outage. The service-level Valkey outage suites keep their in-process TCP proxy.

**Bloom filters**

The `BloomFilter` port answers "definitely not" or "maybe yes" in microseconds and with very little memory. A "maybe" is always confirmed against the real source, because the filter allows false positives and never false negatives. Adapters: Valkey (`BF.*` commands of the Bloom module) and in memory.

| Use                | What for                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Breached passwords | On sign-up or password change, rejects a password present in the public Have I Been Pwned list, without calling external services |
| Revoked tokens     | Discards healthy tokens in memory before querying Valkey                                                                          |
| Processed messages | Idempotency shortcut before querying `processed_messages`                                                                         |
| Cache protection   | Avoids going to the database for keys that do not exist                                                                           |
| Deduplication      | Repeated metering events and incoming webhooks                                                                                    |

Each filter declares its false positive rate (1 % by default) and its periodic rebuild with a scheduled job.

## Identity

The `identity` service issues and controls all identity: users, sessions, devices, MFA, API keys, tenants and groups. The other services only verify, with `@platform/auth`.

`backend/apps/identity` is organized in modules (`users`, `passwords`, `authentication`, `devices`, `mfa`, `passkeys`, `sessions`, `tokens`, `tenants`, `access`, `invitations`, `api-keys`, `customers` and `alerts`), each with `domain`, `application`, `adapters` and `handlers`. A module only uses another through the facade in its `index.ts`. User data is routed by user within the group of their home tenant (`forUser`) and tenant data by tenant (the context tenant, or `forTenant` for another one). Ephemeral tokens (MFA challenges, device approvals, email proofs, password reset, WebAuthn challenges and lockout counters) live in Valkey under the service prefix. Tenant tables have RLS by `tenant_id`, and `user_tenants` is a projection that the use case writes after the commit and that the `identity.membership.changed.v1` consumer repairs. `login_attempts` is partitioned by month and a job deletes anything older than 12 months. Breached passwords are looked up in a Bloom filter (`identity.breached-passwords`) rebuilt by its job. Nobody grants or removes a permission they do not have: the rule applies to roles, groups, members and invitations. Its integration tests start the whole app over HTTP (`backend/apps/identity/src/__tests__/*.int.spec.ts`), the [access matrix](identity/access-matrix.md) is generated from the contract and key rotation follows its [runbook](#rotate-the-identity-signing-keys). Tenant onboarding through `POST /v1/tenants` starts the `TenantOnboarding` saga, which identity orchestrates, account deletion starts `DeleteAccount` and moving a tenant starts `MoveTenant`; the move is operated with its [runbook](#move-a-tenant).

**Sessions and JWT**

| Token                    | What it is                                                   | Lifetime                                                                                                                                      | Where it lives on the client                                                                        |
| ------------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Access token (JWT ES256) | Stateless; each service verifies it with the JWKS public key | 10 to 15 min                                                                                                                                  | Memory                                                                                              |
| Session token (opaque)   | Points to a row in `sessions`; the database stores its hash  | Expires after 1 day without activity; each refresh while the app is in use extends the window by another day, with an absolute cap of 30 days | Web: `__Host-session` cookie, `HttpOnly`, `Secure`, `SameSite=Strict`. Mobile: Keychain or Keystore |

- Header `{ alg: 'ES256', typ: 'at+jwt', kid }`. Claims: `iss`, `aud`, `sub`, `tid` (active tenant), `htid` (home tenant), `sid` (session), `did` (device), `amr` (methods used), `auth_time`, `roles`, `proles` (platform roles), `pv` (permission version of the tenant and the user), `rgn` (region), `sxp` (absolute session cap), `iat`, `exp` and `jti`.
- Web or native channel by header: the mobile app sends `Authorization: Bearer <session token>` on refresh and logout, and `X-Session-Transport: bearer` on login and MFA verification. With that it receives the token in the body. Without those headers the channel is web and the token travels only in the cookie. An `Origin` outside the allowlist responds `PLATFORM.AUTH.ORIGIN_REJECTED`.
- Each refresh rotates the session token. Reusing a previous one revokes the whole session.
- Revoking a session publishes `IdentityEvent.SessionRevoked` and adds the `sid` to a list in Valkey with a TTL equal to the remaining lifetime of the access token. The revocation state lives in the `auth:*` space in Valkey: identity writes it and the other services read it.
- The signing key rotates with `kid` in the JWKS; the previous one coexists during the transition window.
- Passwords with argon2id from `node:crypto` (Node 24.22.2, pinned in `.nvmrc`), at least 12 characters. Changing the password revokes the other sessions.

**Token invalidation**

An access token is valid until its `exp`, so the platform invalidates it earlier with the mechanisms in this table. The guard checks, in order, the signature, the expiration, the session, the epochs and the permission version.

| Mechanism                    | What it invalidates             | How                                                                                                                                             |
| ---------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Revoked session (`sid`)      | A session and all its tokens    | List in Valkey with a TTL equal to the remaining lifetime of the access token, with a Bloom filter in front to discard healthy tokens in memory |
| User epoch (`revokedBefore`) | All of a user's tokens          | Timestamp in Valkey; any token with an earlier `iat` is rejected                                                                                |
| Tenant epoch                 | All of a tenant's tokens        | The same mark at tenant level, for suspensions                                                                                                  |
| Permission version (`pv`)    | Tokens with old roles or groups | The token carries `pv`; if it does not match the current version, it responds `IDENTITY.TOKEN.STALE_PERMISSIONS` and the client refreshes       |
| Emergency key rotation       | All tokens signed with a `kid`  | The `kid` is removed from the JWKS                                                                                                              |

**What triggers each invalidation**: logout, closing all sessions, password or MFA change, deleted device, reuse of a session token, change of roles or groups, suspended user or tenant, an administrator action and a compromised key.

- `identity` publishes `IdentityEvent.TokensRevoked` with the scope (session, user or tenant). Each service updates its local cache within seconds.
- The real-time gateway immediately closes the Socket.IO and SSE connections of the affected sessions.
- Each invalidation is recorded in the audit with its reason and its actor.

**Devices**

- Each registered device stores an ES256 key. Login recognizes it only with a signature by that key over the route, the device's public id, the time, a single-use nonce and the email or the WebAuthn challenge (`device: DeviceSignatureFields`). A proof that does not verify leaves the device as unknown and asks for a second factor.
- `devices` table: readable name ("iPhone · Safari"), platform, first and last seen, last IP, `trustedUntil`, push token.
- `login_attempts` table: each attempt with result, reason, IP, device and `traceId`. It feeds the audit and brute force lockout. An attempt with a nonexistent email is recorded without a user on the default tenant's shard, so a failure costs the same whether or not the account exists.
- The user sees their devices and sessions, closes remote sessions, closes all but the current one and removes trust from a device.
- Personal data under Law 1581: configurable retention and no invasive fingerprinting.

**Lockout after failed attempts**

| Level                             | Rule                                    | Effect                                                                                                   |
| --------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Account and origin (IP or device) | 5 failures in 15 min                    | That origin is locked for 15 min; each new lockout doubles the wait (15, 30, 60 min) up to a cap of 24 h |
| Account                           | 20 failures in 1 h from several origins | Protected mode: only registered devices and passkeys get in; any other origin also needs a code by email |
| IP                                | 50 failures in 15 min on any account    | IP lockout and a WAF rate limit rule against credential stuffing                                         |

- Counters in Valkey with TTL, on `@platform/rate-limit` and its `ValkeyRateLimiter` adapter (sliding window in a Lua script).
- Uniform response `IDENTITY.AUTH.INVALID_CREDENTIALS`, with `Retry-After` when there is a lockout. Nonexistent emails count the same, so the lockout never reveals whether an account exists.
- Protected mode prevents an attacker from locking out the owner: from their registered device or their passkey they still get in.
- When a lockout or protected mode kicks in, the user receives an alert by email and push. It unlocks when the wait expires, with a link by email or from the backoffice with auditing.
- Thresholds configurable per tenant within safe limits. A CAPTCHA challenge (Turnstile or hCaptcha) behind a port is optional from the third failure.
- The same rules apply to MFA attempts, password recovery and API key verification.

**MFA and registered devices**

MFA protects two moments: the registration of each new device, mandatory for every user, and every administrator login.

| Who                                  | When MFA is required                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Customers                            | When registering a device. From a registered device, login uses the code the app generates on its own |
| Tenant and backoffice administrators | On every login                                                                                        |

**Device registration.** The app generates a key pair in Secure Enclave, Android Keystore or WebCrypto (non-exportable) and sends the public key. From then on the device signs its requests and is bound to the user.

**Login from a registered device.** The verifier app gets the 8-digit code with a request signed with the device key and sends it without user intervention. For the customer, login is email and password, or just their passkey.

**Login from a new device** (ends up registering it)

1. `POST /v1/auth/sign-in` with email and password. Responds with the tokens or an MFA challenge with `mfaToken` and `methods`.
2. `POST /v1/auth/mfa/challenges { mfaToken, method }`.
   - If the user already has a registered device: an **8-digit** code (2 to 3 min) visible only in that device's app. A push opens it on the code screen with the context of the attempt (browser, system, approximate city, IP) and the "No fui yo" ("It wasn't me") button.
   - If it is their first device: a **6-digit** code to the verified email (5 min).
3. `POST /v1/auth/mfa/verify { mfaToken, challengeId, code, devicePublicKey }` creates the session and registers the new device, answering the `deviceId` the device signs its approval requests with (`dv1_<user>_<home tenant>_<device>`).

**Passkeys from the first version** (WebAuthn with `@simplewebauthn/server`). They allow passwordless login; a passkey on a registered device satisfies both factors. In the backoffice it is the recommended method. The WebAuthn options and response travel as base64url inside the contract JSON (`optionsJson`, `credentialJson`), and the server validates them with zod before verifying them. In the front, `PasskeyPort` (`auth`) makes and uses them; the web shell implements it over the browser's WebAuthn, the login offers a passkey sign-in and the account registers one. The mobile shell has none until a native adapter exists.

**Rules.** The code is bound to the `mfaToken` that requested it, is stored as an HMAC and is single use. At most 5 attempts per challenge and 3 challenges every 15 min. With a registered device, email is no longer offered. TOTP and recovery codes remain as backup.

**Recovery without a device.** By email, with an immediate alert to all of the user's channels. The wait grows exponentially with each recovery in the last 90 days: 24 h, 48 h, 96 h and so on (`MFA_RECOVERY_BASE_HOURS = 24`).

**Additional step (step-up).** A sensitive operation (changing email or password, disabling MFA, creating API keys) declares it in its contract route with `Access.authenticated({ mfaMaxAgeMinutes: 10 })`, and `@Endpoint` takes it from there like the rest of the access. The guard evaluates it with `evaluateAccess` (F4 design, 3.2.4): if the last MFA is old, it responds `IDENTITY.MFA.STEP_UP_REQUIRED` and the registered device resolves it with its automatic code.

**Security alerts** (always by email and push): login from a new device, verifier registration, password or verifier recovery, email change, MFA disabled, use of a recovery code, API key created or revoked.

**API keys**

- Format `sk_live_<prefix>_<secret>`. The prefix is stored in clear text to look up the key; the secret as an HMAC with a pepper. It is shown only once.
- They belong to a tenant service account, with scoped permissions, expiration, optional allowed IPs, last use and rate limit tier.
- Calls: create (with MFA step-up), list, rotate (the previous one stays valid for N hours) and revoke (an event that invalidates the cache in every service instantly).
- Use cases receive an `Actor` (user or service account) regardless of how it authenticated.

## Multitenancy, groups and backoffice

**Tenants**

- A tenant is an organization. Every user belongs to at least one; end customers can share a common tenant, such as the platform's customers tenant. A user can belong to several with different roles; the JWT carries the active tenant (`tid`) and switching tenant issues a new token.
- Isolation: shared tables with `tenant_id` and Postgres Row-Level Security as a second barrier. The persistence layer sets `app.tenant_id` in every transaction. The behavior of RDS Proxy with these variables is validated in the persistence phase.
- Each tenant has its region and its shard group. A large or shared tenant gets a group of several shards, and one that requires it gets dedicated shards (pool and silo model).
- The tenant is resolved from the JWT, the API key, or the subdomain and a header on public endpoints. It is propagated to logs, events, cache keys, rate limits, feature flags and billing metrics.
- Lifecycle: onboarding with a saga (`SagaType.TenantOnboarding`), suspension for billing, reactivation and deletion with a saga.

**Groups, roles and permissions**

- Within each tenant, users belong to groups; groups have roles; roles have permissions.
- The permission catalog is an enum in code (`Permission.TasksCreate`). Assignments live in the database and are edited without a deploy.
- Each user's effective permissions are cached in Valkey with a per-tenant version.
- Initial tenant roles: `Owner`, `Admin`, `Member`, `Billing`.

**Customers of a tenant's business**

A tenant's business has its own customers, apart from the staff who run it. The `customers` module of `identity` builds accounts and sessions (G13a), the access a business gives its customers (G13b), one login across businesses (G13c) and guests who buy without an account (G13d), sign-in with an SMS code (G13e) and sign-in with Google or Apple (G13f).

- A customer account belongs to one business and lives in that tenant's shard: `customer_accounts`, with RLS by `tenant_id` and the email unique within the business. The same email can hold separate accounts at several businesses, each with its own password until the customer joins them under one login.
- A business opts in with `PATCH /v1/tenant { customerSignUp: 'open' }`; a new tenant starts `closed`. `POST /v1/customer/sign-up` names the business by its slug and answers `202` whether or not the email already has an account there, which receives an "already registered" email instead of the verification one. A business that does not take sign-ups, is not active or is unknown answers `IDENTITY.CUSTOMER.SIGN_UP_CLOSED`. The emailed token is confirmed at `POST /v1/customer/email-verifications/confirm`.
- The password hash sits on the account row. `PasswordsFacade.hash` and `PasswordsFacade.check` apply the same argon2id parameters, policy and decoy hash as for staff, and `check` returns a new hash when the parameters changed.
- `POST /v1/customer/sign-in` opens a session in the same `sessions` table, marked `audience = customer`, with the business as home and active tenant. Refresh and sign-out go through `/v1/auth/refresh` and `/v1/auth/sign-out` with the same rotation and reuse detection. The lockout counts the failures of that email at that business (`LockoutKeys.customer`), apart from any staff account with the same email; an unknown business or email answers like a wrong password.
- The access token has `aud: customer`, `sub` = the customer, `tid` = `htid` = the business, empty `roles` and `proles`, and `pv` `0.0`. `AccessTokenVerifier.verifyCustomer` checks the signature, the lifetime, the session and the epochs; there is no permission version, because the token carries no permissions. A route open to customers declares `Access.customer()`. A customer token never passes a staff route, and a staff token or an API key never passes a customer route; handlers read the customer with `ActingCustomer.of(actor)`.
- Staff of the business list its customers, a page at a time, with `GET /v1/customers` and `identity:customers:read`, which `owner` and `admin` hold.
- A customer signs in at the API of the business's region; from another region the business is unknown.
- Each business defines the permissions of its customers as data (G13b), in its shard with RLS and audit:
  - The catalog (`customer_permissions`): keys such as `orders:place`, two to four lowercase parts joined by colons, with a description. A key still used by a rule set or a grant is not removed (`IDENTITY.CUSTOMER_ACCESS.PERMISSION_IN_USE`).
  - Rule sets (`customer_rule_sets`): a named set of catalog keys, granted as a whole. Changing a rule set changes what every holder gets.
  - Groups (`customer_groups`, `customer_group_members`): a customer joins a group with an optional expiry. A group marked `everyCustomer` holds every customer of the business without members, which is how a business gives defaults to new customers.
  - Grants (`customer_grants`): one rule set or one catalog key, given to a group or to one customer, with an optional expiry. A check constraint keeps exactly one subject and exactly one content.
  - A customer's permissions are the union of its current grants and those of its current groups, kept to the keys the catalog still defines. Grants only add; there is no grant that takes a permission away, and no wildcard keys. An unknown or inactive customer has none.
- The staff manage those rules under `/v1/customer-access/*`: they read with `identity:customers:read` and change with `identity:customer-access:manage`, which `owner` and `admin` hold and which counts as administrative (sign-in asks for a second factor). `GET /v1/customers/{customerId}/access` shows a customer's permissions with the groups and grants behind them; the customer reads its own with `GET /v1/customer/me/access`.
- Business code checks a customer in two ways: a route declares `Access.customer({ permissions: [...] })`, or a handler calls `CustomerAccessResolver.has(actor, key)` from `@platform/auth`. The resolver reads `CustomerGrantSource` (in process in identity, the internal RPC `GetCustomerPermissions` elsewhere) and keeps the answer in memory for the auth cache TTL (5 s), serving the last answer if identity does not respond. A change by the business reaches every service within that TTL, so the token needs no permission version. A service that names no source gives customers no permissions.
- A customer may join their accounts at several businesses of the region under one login (G13c):
  - The index sits in identity's catalog, because the accounts sit in different shards: `customer_login_accounts` holds one row per joined account (customer, business, login, time of the link). The customer is the primary key, so an account is in one login at most. A login holds at most `IdentityLimits.maxCustomerLoginAccounts` (20) accounts.
  - `POST /v1/customer/links { tenant, password }` joins the account with the same email at another business, proved with that account's password. The check uses the sign-in lockout of that email at that business, and an unknown business, one of another region or one without that email answers `IDENTITY.AUTH.INVALID_CREDENTIALS`, like a wrong password. The joined account takes the session account's password hash and its sessions close. An account already in another login answers `IDENTITY.CUSTOMER_LOGIN.ALREADY_JOINED`; the customer unlinks it there first, so two logins never merge.
  - Each account keeps its own copy of the password hash, so a sign-in at any business stays a read of one shard. `POST /v1/customer/me/password` checks the current password under the same lockout, writes the new hash on every account of the login and closes their other sessions. It writes the session's own account last, so if another write fails the old password still opens it and the same request completes the change.
  - `GET /v1/customer/links` lists the accounts of the login, `DELETE /v1/customer/links/{tenantId}` takes one out (it keeps its current password; a login left with one account goes away) and `POST /v1/customer/switch { tenantId }` opens a session at another business of the login without a password, with the `amr` and `auth_time` of the current session.
  - A join or a leave takes a transaction advisory lock on the login, so concurrent links cannot pass the cap. A row whose business no longer lives in the region is left out of every read.
  - Joined logins across regions are designed in `docs/identity/customer-logins-across-regions.md` and built with the second deployed region.
- People may buy from a business as guests, without an account (G13d):
  - A business opts in with `PATCH /v1/tenant { customerGuests: 'open' }`; a new tenant starts `closed`. `POST /v1/customer/guest-sessions { tenant, email, displayName, locale }` is public: a business that does not sell to guests, is not active or is unknown answers `IDENTITY.CUSTOMER.GUESTS_CLOSED`.
  - Each call opens a new guest: a `customer_accounts` row with status `guest`, no password and the email the business sends the purchase to. The email is unique only among the registered accounts (a partial unique index on `pending_verification` and `active`), so guests may repeat it and one guest never sees what another bought with the same email.
  - The guest gets a customer session with `amr: ['guest']`, refreshed and closed like any customer session. A customer route lets a guest through only when it declares `Access.customer({ guests: true })`, which the Dart contracts carry as `allowsGuests`; every other customer route, such as `/v1/customer/me`, answers `403`. A guest has no customer permissions, and business code tells a guest with `ActorGuards.isGuest(actor)`. Idempotency keys on the purchase routes work as on any customer route, keyed by the guest's session.
  - A guest never signs in, and sign-in, sign-up and joined logins ignore guest rows. When an account verifies its email, it claims every unclaimed guest with that email at the business: the guest becomes `claimed` with `claimed_by` and `claimed_at`, one `identity.customer.guest-claimed.v1` per guest goes out in the same transaction, and the guest's sessions close (`guest_claimed`). A verified account claims the guests of later purchases with `POST /v1/customer/me/guest-claims`, which returns the guest ids it took. Each service that keeps what a guest bought moves it to the customer on that event.
  - A business may set `PATCH /v1/tenant { customerGuestRetentionDays }` (1 to 3650, `null` keeps them, the default). The daily `identity.erase-unclaimed-guests` job erases the guests of those businesses that nobody claimed and that are older than the retention: the email becomes `<id>@erased.invalid`, the name `-`, and `erased_at` records when. The guest's id stays, so what it bought keeps pointing at it; a claim by email no longer finds it.
- A customer may verify a phone and sign in with a code sent to it by SMS (G13e):
  - `POST /v1/customer/me/phone-verifications { phone }` sends a six-digit code to a phone in E.164 and `POST /v1/customer/me/phone-verifications/confirm { code }` stores it as `phone` and `phone_verified_at` on the account, replacing an earlier phone. A guest cannot add one. A phone is unique within the business among registered accounts (a partial unique index), and confirming one another account holds answers `IDENTITY.CUSTOMER.PHONE_TAKEN`. Only verified phones are stored; the pending code lives in Valkey.
  - `POST /v1/customer/sign-in-codes { tenant, phone }` is public and always answers `202`: it sends a code only to the verified phone of an active account at an active business, so it never reveals whether a phone has an account. `POST /v1/customer/sign-in-codes/verify { tenant, phone, code }` opens a customer session with `amr: ['sms']`. Any wrong part answers `IDENTITY.AUTH.INVALID_CREDENTIALS` and counts in the sign-in lockout of that phone at that business.
  - A code lives ten minutes, takes five attempts and is used once (an atomic counter and a `GETDEL` in Valkey). A customer or a phone gets at most five codes an hour; further requests send nothing. A code for a phone the account no longer holds does not sign in.
  - Identity sends codes through the `IdentitySmsSender` port, selected with `IDENTITY_MAILER` like the mailer: `memory`, `console`, or `notifications`, which calls `notifications.sms.send.v1`. That RPC is not retried, so a slow provider never sends the same code twice. Notifications renders the text in the account's language and sends it through its `SmsSender` port, `NOTIFICATIONS_SMS_SENDER`: `memory` (allowed only in `local` and `dev`) or `sns`, transactional SMS through SNS. The `sms_send` capability of `service-base` grants `sns:Publish` on every resource except topics, so the API reaches phone numbers and no topic.
- A customer may sign in with Google or Apple (G13f):
  - The client runs the provider's own sign-in, with a nonce it generates, and sends the ID token: `POST /v1/customer/social-sign-in { tenant, provider, idToken, nonce, displayName?, locale }` is public and opens a customer session with `amr: ['social']`. Identity checks the RS256 signature against the provider's JWKS (downloaded over HTTPS and cached, `RemoteJwksKeySource` with `JwkCodec.publicKeyFromRsaJwk`), the issuer, an audience among `IDENTITY_SOCIAL_GOOGLE_CLIENT_IDS` or `IDENTITY_SOCIAL_APPLE_CLIENT_IDS`, the lifetime with a minute of skew and the nonce, raw or as its SHA-256 (Apple's native flow). Each nonce opens one sign-in: it is spent in Valkey until the token expires. A provider without client ids answers `IDENTITY.CUSTOMER.SOCIAL_PROVIDER_UNAVAILABLE`.
  - `customer_social_identities` in the shard links a provider account (`provider`, `sub`) to one customer account of the business, one per provider and customer. It travels in a tenant move and goes away with its account. A linked provider account opens its account even if its email changed at the provider.
  - The first sign-in needs an email the provider verified. It joins the registered account with that email: an active one keeps its password; one still waiting for verification becomes active and loses its password, because whoever set it never proved the email. Without an account it opens a new active one without a password when the business takes sign-ups, else `IDENTITY.CUSTOMER.SIGN_UP_CLOSED`. Either way the account claims that email's guests.
  - `GET`, `POST` and `DELETE /v1/customer/me/social-identities` list, add (proved with an ID token; a provider account of another customer answers `IDENTITY.CUSTOMER.SOCIAL_IDENTITY_TAKEN`) and remove provider accounts. The last way to sign in (no password, no verified phone, no other provider) cannot be removed: `IDENTITY.CUSTOMER.LAST_SIGN_IN_METHOD`.
  - `POST /v1/customer/me/first-password { newPassword }` gives a password to an account without one. The session must come from a provider or SMS sign-in at most ten minutes old (`IDENTITY.CUSTOMER.RECENT_SIGN_IN_REQUIRED`), so an old or stolen session cannot add a way in; an account with a password answers `IDENTITY.CUSTOMER.PASSWORD_ALREADY_SET` and changes it with the current one.

**Backoffice with profiles**

- Platform roles are independent of tenant roles: `PlatformRole.SuperAdmin`, `Support`, `Finance`, `ReadOnly`, extensible.
- `backend/apps/backoffice-api` is the BFF of the backoffice: its HTTP layer accepts only `aud: backoffice` tokens and it calls each service's internal API. It holds no tenant data; its database exists only because every service runs on the same runtime.
- Access with mandatory MFA (passkey recommended) and an optional IP list. Built: identity's `POST /v1/auth/backoffice-token` issues an access token with `aud: backoffice` to a user who holds a platform role and passed a second factor in the last `MfaRules.stepUpMaxAgeMinutes`. It keeps the session, `amr` and `auth_time` of the caller's token. The services accept only `aud: api`, so this token reaches the backoffice BFF and nothing else. On the front, `BackofficeTokens` in `package:auth` exchanges it for the current session token and reuses it until that token changes or it is about to expire; `IdentityConnection.backofficeApiClient` signs with it, and shells hand that client to the microfrontends as `ShellServices.backofficeApi`.
- Impersonation ("view as") with a reason, limited duration, full auditing and a notice to the user.
- Initial views: tenants and users, sessions and devices, audit history, sagas and DLQs, billing and usage, feature flags, deprecations.

## Company console (PaaS)

The platform runs as a service for many companies. Each company is a tenant, and the company console is the backoffice view an operator opens to see and act on one company. Partly built: the `describe`, `summary` and saga list calls, the BFF routes that read them, list the companies, suspend, reactivate, move or close one and act on its stopped sagas, and in the `backoffice` microfrontend the company list (by slug, with search, a status filter, one more page at a time and a notice when the page is partial), the console panel of the tenant detail and the buttons of those actions exist; viewing as a user of the company does not. The microfrontend has one manifest per shell mode. `backofficeManifest` serves the demo shell with every screen. `backofficeLiveManifest` serves the live shell with the same routes over the backoffice API, with the company page at `/backoffice/tenants/:id`, which shows the console without the plan, users and audit of the demo detail. The overview at `/backoffice` reads `GET /v1/overview`; the dead-letter queues at `/backoffice/dlq` are read through the `DeadLetterQueues` port of `@platform/messaging` (`SqsDeadLetterQueues` on AWS, `InMemoryDeadLetterQueues` without it).

**What a company page shows**

| Panel           | What the operator sees                                                                                   | Where it comes from (exists today)                                              |
| --------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Company         | Name, slug, lifecycle (`Provisioning`, `Active`, `Suspended`, `Deleting`), region. Built                 | `identity.tenants.get.v1`; an unknown company answers `404`                     |
| Region          | Region code and the `apiBaseUrl` its users call                                                          | Identity's tenant directory and `REGIONS`                                       |
| Placement       | Per service: shard group, logical shard and physical instance; shared or dedicated                       | Each service's catalog: tenant directory and `shard_instances`                  |
| Services        | The services that hold the company, and whether each one routes it (a move in progress shows both sides) | The same directories, and `tenant_moves` in identity's catalog                  |
| Plan and usage  | Subscription, plan and period; usage per metric against each quota; open invoices                        | Billing's subscriptions, usage aggregates and invoices                          |
| Sagas in flight | Onboarding, moves and other sagas of the company that have not finished, with their current step         | `sagas.sagas.list-unsettled.v1` of the sagas service, from its `saga.instances` |

**Actions**, each one an existing internal RPC or saga, with the operator as actor and a reason in the audit log:

- Suspend or reactivate the company. Built: `POST /v1/companies/{tenantId}/suspend` and `/reactivate` (`SuperAdmin` and `Support`) call `identity.tenants.suspend.v1` and `identity.tenants.reactivate.v1` with the operator as actor and a required reason; identity keeps the reason in `tenants.status_reason`, so the audit trigger writes it to `audit_log` with the operator's id.
- Close it for good. Built: `POST /v1/companies/{tenantId}/delete` (`SuperAdmin` only, with an MFA from the last minutes) calls `identity.tenants.delete.v1` with the operator and a required reason, which starts the `DeleteTenant` saga: identity marks the company `Deleting` (undone back to `Suspended` if a later step fails before the erasure), billing archives its invoices as locked accounting supports, identity drops its members' projections and frees its slug, and every service runs `<service>.tenant-move.erase.v1`, which closes the tenant's gate, deletes its rows on every shard and forgets its placement; files keeps the documents under a legal lock and lists them in `<tenant>/retained-records.json`. Only a suspended organization closes, and not while a member homed in it belongs to another company: both answer `409`. The tenant detail of the microfrontend shows a Close for good button to a super admin on a suspended company, with a required reason and a warning that it cannot be undone; the company then shows as deleting, with the saga in the console.
- Move it to another shard group or region. Built: `POST /v1/companies/{tenantId}/move` (`SuperAdmin` only) calls `identity.tenant-moves.start.v1`, which runs the same use case as `nx run identity:tenant-move`: it records the move in `tenant_moves` with the operator in `requested_by` and the reason, and starts the `MoveTenant` saga. A group that is not a target answers `400`; a company that cannot move or is already moving answers `409`. `GET /v1/companies/{tenantId}/move-targets` lists, through `identity.tenant-moves.list-targets.v1`, the configured groups whose region is part of the deployment, without the one the company lives in. The tenant detail of the microfrontend shows a Move button to a super admin, with the target group and a required reason; the move then shows as a saga in the console.
- Retry, compensate or resolve a saga in `RequiresIntervention` or `CompensationFailed`. Built: `POST /v1/companies/{tenantId}/sagas/{sagaId}/intervene` (the suspend roles) calls `sagas.sagas.intervene.v1` with the intervention and a required reason. `retry` resumes the saga in its direction, `compensate` undoes one stopped going forward, and `resolve` closes it as `Resolved` after a person fixed it by hand; another status answers `409`. The console shows the buttons on each saga that waits for a person, asks for the reason and reloads the console after the change; `compensate` only on a saga stopped going forward.
- View as a user of the company, with the rules of the backoffice.

**How it is built**

- The `backoffice` microfrontend gets a company list and a company page; `backoffice-api`, the BFF with audience `backoffice`, reads each panel from the internal API of the service that owns it. No service reads another's database. `GET /v1/companies/{tenantId}` returns the placement in every service, the unfinished sagas of the company and the billing summary; a service that does not answer marks its entry unavailable instead of failing the page, and a panel the operator's platform roles do not see is `null`.
- Each service answers the read-only `<service>.tenant-directory.describe.v1` with the region, status, ownership, version and each logical shard with its instance it routes the tenant to, read from its own catalog, or a `null` placement when it does not hold the tenant. `defineTenantDirectoryDescribeRpc` in `@contracts/platform` declares it and `TenantDirectoryDescribeModule` from `@platform/tenant-move/nest` answers it in every service. Billing answers the read-only `billing.usage.summary.v1` with the subscription, the usage of the current period against each quota and the open (issued or failed) invoices, newest first. The sagas service answers the read-only `sagas.sagas.list-unsettled.v1` with the sagas of the tenant that are neither completed nor compensated, newest first and at most 50, each with its type, status, direction, current step, attempts and last error code. It reads its `saga.instances` through `SagaStore.unsettled`; `defineTenantSagasRpc` in `@contracts/platform` declares it and the sagas service's `SagasInternalHandler` answers it through `ListUnsettledSagasUseCase`.
- Reads across companies use `AcrossShards` and the catalogs, never a full scan of the shards from the browser. The company list is `GET /v1/companies` over identity's `identity.tenants.list.v1`: each shard of the region returns its first tenants by slug that match the lifecycle and text, the merge keeps the first page, and the cursor is the last slug. It reads beside moves, so a move never blocks it, and a shard that does not answer leaves its companies out and marks the page `partial`. The overview count is `identity.tenants.count.v1`, which counts the tenants of every shard the same way. The list stays ordered by slug: ordering by usage or shard would read billing's aggregates or every service's directory for the whole region before the first page.
- Access is for platform roles only (`SuperAdmin`, `Support`, `Finance`, `ReadOnly`), with MFA. `Finance` sees plan and usage, `Support` sees placement and sagas, and only `SuperAdmin` launches a move.

**Tenancy in plain words**, as the console names it: a company lives in one region, which it chooses; inside the region its data sits in a shard group, one shared shard for a small company and several or dedicated shards for a large one; a shard is a database that lives on an instance with other shards. Moving a company changes its group or region without downtime; growing the platform adds shards or instances without touching companies one by one.

## Agreements: terms, consents and signed documents

The `backend/apps/agreements` service is generic: it handles any document that a user or a tenant must accept or sign, with versions, audiences, evidence and effects on permissions.

**Built.** The catalog database holds the agreements and their immutable versions (`agreements`, `agreement_versions`), the same for every tenant. The backoffice publishes a version through `agreements.versions.publish.v1`, which creates the agreement on its first version (always major), refuses a key that names an agreement with another type, subject, requirement or revocability, refuses a version that takes effect before the latest one, and returns the latest version when a call repeats it. An agreement binds a person (`AgreementSubject.User`) or a tenant (`AgreementSubject.Tenant`). A person's acceptances live in `user_acceptances` in the shard of their home tenant, keyed by `home_tenant_id`, as `users` and `notification_deliveries` are. A tenant's live in `tenant_acceptances` in its shard, under row security. Both tables move with the tenant. A row is evidence (version, document hash, method, IP, user agent, device and `traceId`). Nothing deletes it: a withdrawal sets `revoked_at`.

The person reads `GET /v1/agreements/pending` (blocking first) and `GET /v1/agreements/acceptances`. They accept the version in force with the hash of the document they saw, through `POST /v1/agreements/versions/{versionId}/acceptances`, or for the active tenant through `.../tenant-acceptances` with `agreements:sign`. Withdrawing a revocable consent goes through `POST /v1/agreements/{agreementId}/revocation` (or `tenant-revocation`). Accepting publishes `AgreementsEvent.Accepted` and withdrawing publishes `AgreementsEvent.Revoked`, both through the outbox in the same transaction. Another service asks what a person still has to accept with `agreements.pending.check.v1`. Each agreement names its method: `click`, `code` or `device_signature`. For `code`, `POST /v1/agreements/versions/{versionId}/codes` emails the person a 6-digit code through notifications (`agreement_code` template, address and language from identity's profile). The acceptance then carries `{ codeId, code }`. Only a SHA-256 of the code is kept in `acceptance_codes`, in the person's shard. A code works once, for that version only, for 10 minutes and within 5 wrong tries. A missing code answers `AGREEMENTS.CODE.REQUIRED`; a wrong, expired or used one answers `AGREEMENTS.CODE.INVALID`. For `device_signature`, the acceptance carries the registered device's ES256 signature, as identity's own device routes take it: over the acceptance route id (`agreements.acceptance.user.create` or `agreements.acceptance.tenant.create`), then the version id and the hash. Agreements checks it through `identity.devices.verify-signature.v1`, which verifies it against the device's key and spends its nonce. It refuses a device of another person before checking, so the nonce of that signature stays unspent. The evidence keeps the public id of the device and the signature. Audiences are everyone, a tenant, a role and a region; the region stands in for the country because the actor carries a region. Deleting an account leaves the acceptances alone: `DeleteAccount` does not call agreements, because an acceptance is the evidence of a legal act (who accepted which version, when, how and from where), kept under the legal-obligation exception to erasure. Revocable consents are withdrawn, not erased. The codes are not evidence: the hourly `agreements.purge-expired-codes` job deletes every code a day after it expired, on every shard, used or not. Each acceptance gets an evidence PDF: agreements consumes its own `AgreementAccepted` from the `agreements-evidence` queue, writes a plain-text PDF (`TextPdf`, by hand with the standard Helvetica fonts, no library) with the agreement, the version and its document hash, the subject, the person, the method, the time and what the request carried (IP address, user agent, device and signature, trace), and stores it through files' `files.documents.store.v1`, locked for `AgreementsLimits.evidenceLockDays` (ten years), with the acceptance id as the idempotency key. The acceptance then shows the file as `evidenceFileId`; an acceptance that has one is skipped, so a repeated delivery stores nothing new. The labels of the PDF are in English. The backoffice lists the agreements and publishes versions through `backoffice-api`: `GET /v1/agreements` (every platform role) calls `agreements.agreements.list.v1`, and `POST /v1/agreements/versions` (`SuperAdmin` only) calls `agreements.versions.publish.v1`; a refusal of agreements answers 409 `PLATFORM.CONFLICT.VERSION_MISMATCH` with its code in `details.cause`. The backoffice microfrontend shows them at `/backoffice/agreements`, in demo and live mode: each agreement with its versions, newest first, and for a super admin a dialog that publishes a version of an existing agreement, or the first of a new one, for everyone. The document is uploaded to files beforehand; the dialog takes its id, hash and effective day. Other audiences are published through the RPC. Agreements also serves the job and flag RPCs, so its job and flags show in the backoffice screens, and a service generated from the template serves them from the start. The account microfrontend shows the person's agreements at `/account/agreements` in live mode too: the pending ones, accepted by click or with the emailed code (a tenant one through the tenant routes, which need `agreements:sign`), and the acceptances, each with its agreement's title and revocability, whether it was withdrawn and whether its evidence PDF is stored, with a button to withdraw a revocable consent in force. An agreement signed with a device only says so there: the web screen has no device key. Plan, group and feature audiences and the `DigitalSignatureProvider` port (waiting for a provider to be chosen) are still planned.

| Concept        | What it is                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Agreement type | `AgreementType` enum, extensible: `TermsOfService`, `PrivacyPolicy`, `DataProcessingConsent`, `MarketingConsent`, `FeatureTerms`, `Contract` |
| Document       | Immutable version of an agreement: content stored in `files`, SHA-256 hash, language, effective date and change type (major or minor)        |
| Audience       | Who it applies to: everyone, a tenant, a role or a region (built); a plan, a group or a feature (planned)                                    |
| Requirement    | Blocking (without accepting, what it protects cannot be used) or optional, with a grace period                                               |
| Acceptance     | Who, when, which version and hash, IP, device, `traceId` and method                                                                          |
| Revocation     | Withdrawal of a revocable consent, with date and immediate effect                                                                            |

**Acceptance methods, from least to most evidence**

1. Click on "Acepto" ("I accept").
2. Click plus a verification code (6 digits by email or the registered device's automatic code).
3. Signature of the document hash with the registered device's key.
4. Certified digital signature by an external provider, connected through the `DigitalSignatureProvider` port.

**Use in endpoints**

```ts
@Endpoint(CreateReportRoute)
@RequiresAgreements(AgreementType.DataProcessingConsent)
```

Built. `@platform/agreements` holds `AgreementChecker` and the guard, with the same shape as `@Quota` in `@platform/quotas`. A service imports `AgreementsGateModule`, declares the agreements contract among its peers and adds `agreementsGateErrorCatalog` to its error catalogs. For a person, the guard calls `agreements.pending.check.v1` with the actor's tenant, home tenant, roles and region. While a blocking agreement of those types is pending, the response is 403 `AGREEMENTS.ACCEPTANCE.REQUIRED`, and `details.agreements` lists the keys of those agreements. The frontend then reads `GET /v1/agreements/pending` and shows them. An agreement in its grace period or optional lets the request through. A service account, a customer or the system passes, because agreements bind people. The check calls agreements on every request, with no cache, so an acceptance or a withdrawal takes effect at once. If agreements does not answer, the response is `PLATFORM.DEPENDENCY.UNAVAILABLE`. No route uses it yet.

**Effects on permissions.** Accepting an agreement publishes `AgreementsEvent.Accepted`, which can enable permissions or features (for example, sharing data with a third party). Revoking it publishes `AgreementsEvent.Revoked` and removes them.

**Versions.** A major change requires accepting again and becomes blocking when the grace period expires. A minor change is only notified.

**Evidence.** Each acceptance or signature generates a PDF package with the document, the record (who, when, how) and the hashes, stored immutably (S3 Object Lock). The user and the backoffice download it.

**Legal framework.** The design follows Law 1581 of 2012 (prior, express, informed and revocable consent) and Law 527 of 1999 with Decree 2364 of 2012 (data messages and electronic signature). The texts and the signature level of each agreement are validated with legal counsel.

**Backoffice.** Create versions, schedule when they take effect, see the acceptance percentage per audience and export evidence.

## Contracts and internal API

Contracts are the only way one service knows another and the front knows the backend. They are written once, in TypeScript with zod, and from them come the intermediate JSON and the front's Dart.

**Where they live**

```text
backend/libs/contracts/
  platform/              @contracts/platform: kit, cross-cutting schemas and PLATFORM.* catalog
  <service>/             @contracts/<service>: what the service exposes
    src/
      enums/             only enums (accesses, error codes, routes, calls, events)
      constants/         constant values and `as const` objects
      types/             interfaces
      schemas/           zod schemas with `satisfies z.ZodType<Type>`
      http/              public routes the front consumes
      internal/          internal RPCs between services
      events/            published events
      errors/            the service's error catalog
      contract.ts        the service's ServiceContract
    export/contract.json generated, committed to git
```

Contracts exist for `platform`, `identity`, `tasks`, `notifications`, `reports`, `billing`, `files`, `agreements`, `sagas`, `webhooks` and `backoffice-api`. The projects carry the tags `type:contracts` and `scope:<service>`.

**`@contracts/platform` kit**

- `defineRoute`: method, path, request and response schema, error codes and access requirement (`Access.public()` or `Access.authenticated(...)`).
- Streaming routes: a route with `events` (it needs a `response`) also answers `Accept: text/event-stream` as server-sent events. Each `message` event carries one value of the `events` schema, and the stream ends with one `result` event holding the response or one `problem` event holding the Problem Details. In Nest, `EventStreamInterceptor` opens the stream, the handler sends progress through `@Events()` (null when the client asked for JSON) and returns its response as usual, and a client that goes away stops the handler. A route with `idempotencyKey` cannot stream. In Dart, `ApiClient.stream` yields `RouteProgress` and then `RouteResult` over a `StreamingTransport` (`PackageHttpTransport` and the session transport of `auth`); any other transport, a JSON answer or an API on Lambda, whose response API Gateway buffers, gives the result alone. `ServerSentEventReader` in `api` reads the events, and the notifications stream reuses it.
- `defineRpc`: internal RPC with `id`, `input`, `output`, `idempotent`, `mutating`, `compensatedBy` (or `Compensation.None` with `compensationReason`), `errors`, `timeoutMs`, `retry` and `description`.
- `defineEvent`: CloudEvents type with the version at the end and the payload schema.
- `defineErrorCatalog`: error catalog (see [Errors](#errors)).
- `defineServiceContract`: brings together everything above and validates unique names and identifiers.
- `validateContract` and `fieldErrorsFromZod`: translate zod issues into `FieldError` with `PLATFORM.VALIDATION.*` codes.

**An RPC with its declared compensation**

```ts
export const RevokeUserSessionsRpc = defineRpc({
  id: IdentityRpc.RevokeUserSessions,
  input: RevokeUserSessionsInputSchema,
  output: RevokedSessionsSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Revoking sessions is not undone for security: the user signs in again.',
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: "Revokes all of a user's sessions and publishes the event.",
});
```

`defineRpc` rejects an RPC that changes data without `compensatedBy`, a `Compensation.None` without a reason, an RPC that compensates itself and error codes with an invalid format or repeated.

**From TypeScript to Dart**

1. `pnpm nx run contracts-export:export` writes `backend/libs/contracts/<service>/export/contract.json`: JSON Schema 2020-12 with enums, constants, schemas, routes, calls, events and errors.
2. `dart run contracts_gen` (inside `front/`) reads those JSON files and writes `front/packages/contracts/lib/src/<service>/{enums,constants,types,schemas,http}` with the header `// GENERATED, do not edit.`.
3. `pnpm nx run contracts-export:check` and `dart run contracts_gen --check` fail if what is committed differs from what the TypeScript produces. CI runs them in the `contracts` job.

A change in `backend/libs/contracts` includes, in the same commit, the exported JSON and the regenerated Dart. A new service needs no registration: `ContractsDiscovery` exports every `backend/libs/contracts/<service>` it finds.

**Validate before calling**

Every client validates the request against the contract before going out on the network. The server always validates again: the server is the authority.

- Backend: `InternalClient.call(call, input, options)` validates the input with the RPC's schema. If it is invalid, it returns `protocol-violation` with the `FieldError` list and does not call the transport. It also validates the output and the error codes when it receives them.
- Front: `ApiClient` from `front/packages/api` validates the request with the generated validator. If it fails, it throws `ContractViolationException` with the same `FieldError` list as the server and does not call the `HttpTransport`. Error responses are read as `ProblemDetails` and thrown as `ApiErrorException`.

**Internal API** (`@platform/internal-api`)

The `defineRpc` descriptor is passed directly to the internal API pieces, without classes or decorators:

```ts
registry.register(RevokeUserSessionsRpc);
router.register(RevokeUserSessionsRpc, handler);
const outcome = await client.call(RevokeUserSessionsRpc, input, {
  idempotencyKey,
});
```

- `ContractRegistry` registers the RPCs and validates that each `compensatedBy` exists.
- `InternalRouter` is the server side: it validates the input, applies idempotency per tenant, call and key with a three-state claim, checks deadlines and results against the contract and dispatches to the handler.
- `InternalClient` is the client side: it applies retries, backoff and a time budget. It only retries `idempotent: true` calls, and only on `transient-failure` or `uncertain`.
- The result is always an `RpcOutcome`: `success`, `business-error` (a code declared in the contract), `transient-failure`, `uncertain` or `protocol-violation`. The caller decides what to do with each case.
- Server idempotency has two stores: `InMemoryProcessedRpcStore` for tests and `TypeOrmIdempotencyStore` from `@platform/adapters-postgres`. `InternalRouter` receives the service's `TransactionManager` and stores the result in the same transaction as the handler's effects.
- While the handler runs, `ClaimKeeper` renews its key's lease every 2 s: another attempt with the same key responds `in-progress` and only takes it over if the owning process stopped renewing it. The handler receives in `RpcMeta.signal` a signal that aborts when the attempt's deadline expires.
- Before running a saga compensation, `CompensationTombstones` leaves a tombstone on the key of the step it undoes: a late delivery of the step no longer applies its effect.
- An error thrown by the handler is classified with the service's `FailureClassifier` (`PlatformFailureClassifier`, with the Postgres, AWS and Valkey rules): a database failover is `transient-failure` and the client retries.

Three transports exist: `InProcessTransport`, the HTTP one, `POST /internal/calls/:callId`, with `HttpTransport` and `InternalApiController`, and direct invocation of a Lambda function, with `LambdaTransport` and `DirectInvocationHandler`. A service's own RPCs stay in process (`LocalFirstTransport`); for the others, `RuntimeRoutedTransport` picks the way the callee runs, so the caller never knows how the callee is deployed:

- A callee whose API runs on Lambda is invoked directly by its function name, from `INTERNAL_API_FUNCTIONS`. The event is an `InternalInvocation` (`internal-rpc.v1`) with the RPC id, the input and the same metadata headers HTTP sends; `LambdaBootstrap.http` hands it to the `DirectInvocationHandler` of the service, which calls the router and answers `{ outcome }` without HTTP or loopback. Permission to invoke the function authenticates the call, so nothing is signed. A function that fails while running is `uncertain` (`function-failed`) and one Lambda refuses to run, such as a throttled invocation, `transient-failure` (`function-rejected`).
- Any other callee is called over HTTP at its base URL, from `INTERNAL_API_BASE_URLS`.

Each callee has a base URL or a function, never both; the service does not start otherwise. In AWS the platform stack lists the services whose API runs on Lambda in `lambda_api_services`, service-base writes `INTERNAL_API_FUNCTIONS` and grants `lambda:InvokeFunction` on those functions instead of `vpc-lattice-svcs:Invoke` on their Lattice services, and a precondition checks that the list matches each service's `api.runtime`. The VPC reaches Lambda through an interface endpoint. The Lattice `LAMBDA` target stays, so an HTTP caller still reaches a Lambda API. gRPC is not built.

**The internal edge**

| Where                  | Path                                                                                                                                        | Who the caller is                                                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AWS                    | VPC Lattice, one Lattice service per service, with a listener rule for `/internal/calls/*` to an `IP` target (Fargate) or a `LAMBDA` target | SigV4 with `AWS_IAM` auth policies built from the topology `callees`. Lattice writes the caller role in `x-amzn-lattice-identity`, and `LatticeIdentityAuthenticator` maps it to the caller service |
| Local and the emulator | HTTP between the processes                                                                                                                  | HMAC with a shared secret and its previous value, over a signed text that leaves `traceparent` out                                                                                                  |

- `/internal` is never on the public API: the HTTP API gets only the `route_prefixes` of each service, and a `service` stack validation rejects any prefix or pattern that could reach it.
- The identity header is trusted only when the request came from Lattice. The Lattice translator of `LambdaBootstrap` writes it from the event, drops any copy the request carried and forwards the RPC to the Lattice target listener on loopback; a Fargate API has that listener on `LATTICE_PORT`. The listener records the identity in `LatticeEntries`, and `InternalApiController` reads it only from there. The API Gateway and Function URL mapper and the HTTP middleware of `HttpApplicationSetup` delete the header on every other entry.
- The HMAC signed text starts with a format version, sent in `x-internal-signature-version`; a verifier that receives another one answers 401 and logs both.
- Lattice enforces which service may call which service. Which call a caller may make is not checked: that allowlist is a backlog item, built before a service that another team owns joins the network.

**Contract rules**

- Every RPC that changes data declares its `compensatedBy`, or `Compensation.None` with a reason.
- Every RPC is idempotent by key: the server returns the stored result if the RPC repeats.
- An incompatible change creates a new version of the RPC or the event. The previous one coexists while anyone uses it.

## Message bus

`backend/libs/platform/messaging` dispatches events and commands without the business code knowing whether they go to a topic or a queue. A typed topology is the single source of truth: from it come runtime dispatch, infrastructure, the local environment, the tests and the documentation.

| Type    | When                                         | Mechanism                         | Example                                     |
| ------- | -------------------------------------------- | --------------------------------- | ------------------------------------------- |
| Event   | Something happened and others care           | Topic with one queue per consumer | `TasksEvent.TaskUpdated` to `notifications` |
| Command | Ask a specific service for work              | Queue of the owning service       | `ReportsCommand.GenerateReport`             |
| Query   | An immediate piece of data not worth copying | Internal API                      | `TasksRpc.GetTaskSummary`                   |

**Topology**

```ts
const tasksEvents = new TopicDef(Topic.TasksEvents);
const reportsCommands = new QueueDef(Queue.ReportsCommands).deadLetter({
  maxReceiveCount: 5,
});

export class PlatformTopology extends Topology {
  topics = [tasksEvents];

  queues = [
    new QueueDef(Queue.NotificationsTasksEvents)
      .subscribesTo(tasksEvents, { types: [TasksEvent.TaskUpdated] })
      .retry(
        RetryPolicy.exponential({
          maxAttempts: 6,
          baseMs: 2_000,
          maxMs: 600_000,
          jitter: true,
        }),
      )
      .deadLetter({ maxReceiveCount: 6, retentionDays: 14 }),
    reportsCommands,
  ];

  routes = [
    Route.event(new TaskUpdated()).to(tasksEvents),
    Route.command(new GenerateReport()).to(reportsCommands),
  ];
}
```

**What comes out of the topology**

- **Runtime**: `bus.publish(event)` and `bus.send(command)` resolve the route and use the configured adapter (SNS and SQS on AWS).
- **Terraform**: a command exports the topology to JSON and the module creates topics, queues, DLQs, subscriptions with filters and IAM permissions. Adding a topic connected to three queues means editing this class.
- **Local**: a script creates the same in LocalStack; tests use an in-memory bus.
- **Documentation**: AsyncAPI.
- **Startup validation**: each route points to a declared topic or queue and each event has its schema.

**Message format**

Messages follow CloudEvents 1.0, the CNCF specification for provider-independent events. Any broker or external consumer understands them.

```json
{
  "specversion": "1.0",
  "id": "<uuidv7>",
  "type": "tasks.task.updated.v1",
  "source": "/services/tasks",
  "subject": "<taskId>",
  "time": "...",
  "datacontenttype": "application/json",
  "traceparent": "00-<traceId>-<spanId>-01",
  "tenantid": "...",
  "actorid": "...",
  "data": {}
}
```

**Consumers**

- They are declared with `@Subscribe(TasksEvent.TaskUpdated)` in a `handlers/*.consumer.ts` file.
- They run on Lambda (batches with partial failures) or on Fargate (long polling) with the same `MessageDispatcher`: it validates the schema, checks idempotency (`processed_messages`), restores `traceId`, tenant and actor, and runs the handler.

**Retries and DLQ**

- Real exponential backoff: the dispatcher computes `base · 2^attempt + jitter` and applies it with `ChangeMessageVisibility`, because SQS on its own retries at a fixed interval.
- Permanent errors (validation, corrupt message) go straight to the DLQ without spending retries.
- Each DLQ has an alarm, a backoffice view and inspection and redrive with `StartMessageMoveTask` (`SqsDeadLetterQueues`, served by backoffice-api under `/v1/dead-letter-queues`; a FIFO queue is redriven message by message).

**Additional guarantees**

- Outbox: the event is stored in the same transaction as the change, published right after the commit, and a periodic sweep picks up anything left behind.
- Ordering per aggregate with FIFO queues and `MessageGroupId = aggregateId` when order matters. A FIFO queue is received one message at a time, by the poller and by a Lambda consumer (`batch_size = 1`, a `service` stack check): each message of a batch counts a receive, so the messages behind a retried one would use up their attempts while they wait and reach the dead-letter queue unhandled.
- Claim-check in file storage for messages that exceed the maximum size.
- Delayed messages: `bus.send(cmd, { delay })` uses the queue delay up to 15 min and the scheduler for longer delays.

## How a saga works

The saga engine coordinates calls across services with a persistent log of each step. If the node running a saga goes down, another one picks it up exactly where it left off, including half-finished compensations. The saga orchestrates; each RPC's retries and timeouts belong to the internal API client.

Sagas are orchestrated by the service that owns them. `backend/apps/sagas` holds the engine and the saga log: `Saga` and `SagaManager` are all a service imports from it, through `@apps/sagas/engine`, and `SagaEngineModule.forRoot({ sagas, log })` from `@apps/sagas/engine/nest` wires them. Each service defines its own sagas next to the module that needs them; identity owns `TenantOnboarding`, `DeleteAccount` and `MoveTenant` in `apps/identity/src/shared/sagas/`. The owning service writes the log straight to the saga log database with `SAGA_LOG_DB_*`, with no RPC in between, and only the engine's classes touch that database. The sagas service runs no sagas of its own: it applies the log's migrations, purges settled sagas and answers the queries. Choreography stays as events.

In short:

1. **Define.** A class that extends `Saga` lists its steps in `define` with `this.step(Call, { input, onSuccess, compensationInput })`. Each step names the `defineRpc` contract of the service that runs it, and the compensation comes from that contract's `compensatedBy`. Only the last steps can be `forwardOnly`. `maxLifetimeMs` bounds the saga (one day by default).
2. **Start.** The owning service calls `SagaManager.start(TheSaga, { state, sagaId, tenantId, requestedBy })`. Inside a transaction the start waits for the commit, so a saga never acts on a change that rolled back; a crash between the commit and the start loses the saga, a trade-off recorded in the decisions. In identity, `SagaRequests` does it. The saga id is the idempotency key, so a repeated start starts nothing.
3. **Run.** Each step is written as `Dispatched` before the RPC and stored with its result after it (write-ahead, below). The participant stores `sagaId:step:direction` and its result before answering, so a repeated call returns the same result.
4. **Fail.** Any failure of a step that can be undone compensates every finished step in reverse order: a business error, a protocol violation, retries exhausted (`RETRIES_EXHAUSTED`) or the deadline. Each forward step records its compensation in the log when it is dispatched and again when it succeeds, and the compensation is sent from that record alone. Forward-only steps are retried until they complete. Only a failing compensation, or a forward-only step that cannot finish, asks for a person.
5. **Recover.** Each owning service runs `SagaRecoveryJob`, which resumes its own saga types whose lease expired or whose retry is due, from the log. `SagaManager.recover` finishes a saga without its definition, from what the log recorded: it undoes a saga going forward (`PLATFORM.SAGA.ABANDONED`), keeps compensating one that was, and sends a recorded forward-only step again. The sagas service's recovery job sweeps every saga type and uses it for each saga whose owner left it unfinished for five minutes (`SagaEngineModule.ABANDONED_AFTER_MS`).
6. **Query.** The sagas service answers `GET /v1/sagas/{sagaId}` for the requester, `sagas.sagas.get.v1` for the service that started a saga, `sagas.sagas.list-unsettled.v1` with the unfinished sagas of a tenant for the company console, which acts on a stopped one with `sagas.sagas.intervene.v1`, and, for the backoffice, `sagas.sagas.list-region.v1` with the unfinished sagas of every tenant and `sagas.sagas.describe.v1` with one saga, its trace id and its step journal. backoffice-api serves those two as `GET /v1/sagas` and `GET /v1/sagas/{sagaId}`.

**Definition with classes and contracts**

```ts
export class TenantOnboardingSaga extends Saga<TenantOnboardingState> {
  readonly type = SagaType.TenantOnboarding;

  protected define(): void {
    const tenant = (s: TenantOnboardingState) => ({ tenantId: s.tenantId! });
    this.step(CreateTenantRpc, {
      input: (s) => ({ name: s.tenantName, ownerId: s.ownerId }),
      onSuccess: (s, out) => {
        s.tenantId = out.tenantId;
      },
      compensationInput: tenant,
    })
      .step(TasksTenantDirectoryPlaceCall, {
        input: (s) => ({
          tenantId: s.tenantId!,
          region: s.region,
          group: s.group,
        }),
        compensationInput: tenant,
      })
      .step(OpenBillingAccountCall, {
        input: (s) => ({ tenantId: s.tenantId!, plan: s.plan }),
        compensationInput: tenant,
      })
      .step(ActivateTenantRpc, { input: tenant, compensationInput: tenant })
      .step(NotifyOwnerCall, {
        input: (s) => ({ tenantId: s.tenantId!, ownerId: s.ownerId }),
        compensationInput: (s) => ({
          notificationId: s.welcomeId,
          ownerId: s.ownerId,
        }),
      });
  }
}

// In identity, with TenantOnboardingSaga registered by SagaEngineModule.forRoot:
await this.sagas.start(TenantOnboardingSaga, {
  state,
  sagaId,
  tenantId,
  requestedBy: owner.userId,
});
```

The real saga places the tenant in every directory follower before opening the billing account; the example shows one of the placements, and the names are illustrative. Each step receives the `defineRpc` descriptor that the owning service publishes in `@contracts/<service>`. The input and output types come from its zod schemas, and the compensation comes from its `compensatedBy`, so the saga uses the reverse RPCs that service already declares. Renaming an RPC breaks the build.

**Startup validations**

- Every step that changes data has a compensation, except the forward-only steps (`forwardOnly: true`), which come only at the end of a saga, are idempotent and are retried until they complete.
- The saga's `maxLifetimeMs` (one day by default) plus `maxSuspendAgeMs` fits in the time participants keep the result of an RPC.
- Each referenced contract is registered and its reverse exists.

**Log in the database**

The saga log is its own database set: the catalog and the shards of the `sagas` service, apart from the database of the service that runs the saga. It is a `KeyedDatabaseSet` keyed by saga id. The set routes every saga to its shard, and adding a shard never strands a running saga. The `tenant_id` column keeps the tenant the saga acts on, which its RPCs use. The log is not tenant data, so it has no row security and a tenant move does not copy it. The saga starts after the business transaction that needs it commits.

| Table                                | Content                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saga.instances`                     | Saga type, status, `state`, current step, step count, direction, `version`, lease, `next_attempt_at`, deadline, tenant, actor, `traceparent` and idempotency key                                                                                                                                                                |
| `saga.step_log`                      | One record per step attempt: RPC, direction (forward or compensation), status, key `sagaId:step:direction`, input and output (encrypted when they carry personal data), error code and dates. A forward record also keeps its compensating RPC and payload, whether that payload is built, and whether the step is forward-only |
| `saga_directory` (the sagas catalog) | Where each saga lives: saga id, type, tenant, requester, idempotency key (unique per tenant across shards). The shard is the route in `shard_keys`. No payloads                                                                                                                                                                 |

`TypeOrmSagaStore` implements the `SagaStore` port over that set and never names a shard. It stores the instance and its step in the same transaction on the saga's shard, and each guarded write is an `UPDATE ... WHERE version = :v AND lease_token = :t`. Recovery, retention and the unsettled list walk every shard of the set. A saga's result is read through `GET /v1/sagas/{sagaId}` or `sagas.sagas.get.v1`. A job purges finished sagas, with their directory entries and routes, after the retention period, and a large payload is stored by reference.

**Protocol of each step (write-ahead)**

1. In one transaction: records the step as `Dispatched` with its key `sagaId:step:direction` and advances the instance's `version`.
2. Calls the RPC with the internal API client, which applies its own retry and timeout policy.
3. In another transaction: stores the result, updates the `state` and decides the next step.

If the process dies between step 1 and step 3, the record stays in `Dispatched`. On resuming, the saga repeats the RPC with the same key. The target service returns the stored result if it had already run it, or runs it for the first time. The effect happens only once.

**Recovery**

- Whoever runs a saga takes a lease (`lease_owner`, `lease_until` = now + 30 s) and renews it while working.
- `SagaRecoveryJob` runs every 5 seconds and when each instance starts, as a `ScheduledJob` in the worker in every environment. It walks the shards of the saga log, takes with `FOR UPDATE SKIP LOCKED` the active sagas with an expired lease or a due `next_attempt_at` and resumes them from the log. The owning service resumes it, without depending on whoever invoked it.
- Asynchronous steps (reply through a queue) stay in `WaitingReply`, correlated by the key. If the reply takes longer than the contract declares, recovery resends the command with the same key.

**How it reacts to each result**

| Client result      | Going forward                                                                                                                                            | During compensation                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `Success`          | Next step                                                                                                                                                | Next compensation                                            |
| `BusinessError`    | Starts compensation in reverse order. In a forward-only step, status `RequiresIntervention`                                                              | Status `CompensationFailed`, alert and manual intervention   |
| `TransientFailure` | Status `Suspended`; recovery resumes it later. When `deadline_at` is reached, it compensates                                                             | Status `Suspended`; recovery keeps trying until it completes |
| `Uncertain`        | Status `Suspended` with `PLATFORM.SAGA.UNCERTAIN_OUTCOME`; it is retried with the same key. When `deadline_at` is reached, it compensates from that step | Status `Suspended`; recovery keeps trying until it completes |

Compensations are idempotent and tolerate the case where the original call was never applied (they respond success without doing anything). That is why a step with an uncertain outcome is compensated safely.

A step has an uncertain outcome when the RPC exceeds `maxStepDurationMs` or ends by timeout or cancellation. If the suspension runs out (by default, more than 20 attempts or 24 hours), the saga compensates with `PLATFORM.SAGA.RETRIES_EXHAUSTED`; a forward-only step moves to `RequiresIntervention`. The next attempt is never scheduled after `deadline_at`. The details are in.

**Isolation.** While the saga runs, the resources involved stay in an intermediate domain state (for example, tenant `Provisioning`) so nobody uses them half-done.

**Operation and visibility**

- The backoffice shows the timeline of each saga with its steps, inputs, outputs and errors, linked by `traceId`.
- Audited manual actions: retry a step, force compensation, mark as resolved with a reason.
- Events `PlatformEvent.SagaCompleted`, `SagaCompensated` and `SagaCompensationFailed`; metrics for duration and stalled sagas; an alarm on `CompensationFailed`.

**Sample sagas**: tenant onboarding, account deletion across every service (habeas data) and moving a tenant between shards.

Simple flows, with no need to undo, remain as event choreography.

**Current code.** The `sagas` service provides the complete protocol (write-ahead, lease, forward-only steps, uncertain outcome, recovery) on the `SagaStore` port, persisted by `TypeOrmSagaStore` in the shard's `saga` schema; `CrashingSagaStore` tests recovery (persistence design, section 5).

## Shared capabilities

**Files** (the storage and the `files` service are built)

`@platform/files` holds the `FileStorage` port: `put`, `get` (a stream), `head`, `delete`, `createUploadUrl`, `createDownloadUrl` and the multipart operations `startMultipartUpload`, `createPartUploadUrl`, `putPart`, `completeMultipartUpload` (joins parts 1 to n, or answers `false` and leaves the upload open while one is missing) and `abortMultipartUpload`. `FileKeys` checks every key (S3's safe characters, no empty, `.` or `..` segments, at most 1024 characters), media type, size and link lifetime (one second to seven days) before the provider is called; provider failures become `PLATFORM.FILES.STORAGE_FAILED`, retryable when S3 or the network failed. Adapters:

- `S3FileStorage` (`@platform/adapters-aws`): presigned `PutObject` links that sign `Content-Type` and `Content-Length`, so S3 refuses another type or size, and presigned `GetObject` links with `Content-Disposition`. A part link is a presigned `UploadPart` that signs `Content-Length`; completing lists the uploaded parts, so the client never returns their `ETag`s. The bucket's lifecycle aborts a multipart upload left open for seven days. `S3FileStorageFactory` builds one per bucket.
- `InMemoryFileStorage`: for `local` and tests (`LocalOnlyAdapters` refuses it elsewhere). Its links come from `ServedLinks`, an HMAC-SHA256 token with the purpose, key, expiry, type and size, pointing to `/v1/files/links`. `ServedLinksController` (`@platform/files/nest`) serves that path outside the contract, like health: `PUT` checks the type and the exact size before storing, or only the size of a part link (`upload-part`), `GET` streams the bytes with `Content-Disposition`, and a forged, foreign or expired token answers 404. `HttpModule` takes `rawBodyPaths` so the JSON body policy leaves that path alone.

One contract suite (`runFileStorageContract`) runs on both, on S3 against LocalStack with presigned signatures checked.

The `files` service stores the metadata (`files` table: tenant, owner, name, type, size, status, `ready_at`) and exposes the flow. Permissions `files:read` and `files:write`; the member role has both.

1. `POST /v1/files/upload-intents` with name, type and size (at most 5 GiB). Responds 201 with the file in `pending_upload` and the upload link (`url`, `method`, `headers`, `expiresAt`, 15 minutes). Above 100 MiB the storage opens a multipart upload, kept on the row (`multipart_upload_id`), and the response carries `parts` instead of `upload`: one link per 16 MiB part, part 1 first, the last one with the rest (at most 320). `Idempotency-Key` is optional. An optional `sha256` (standard base64, only up to 100 MiB: a multipart upload carries no checksum) binds the link to those bytes: the client sends it in `x-amz-checksum-sha256`, S3 or the served link refuses other bytes, completion requires the storage to report the same digest, and the file shows it.
2. The client uploads directly to the link. The object key is `<tenantId>/<fileId>`.
3. `POST /v1/files/{fileId}/complete` reads the object with `head`, joining the parts of a multipart upload first. No object, or a part still missing: `FILES.UPLOAD.MISSING` (409), and the file stays pending. Another size or type: the bytes are deleted, the file becomes `rejected` and the call answers `FILES.UPLOAD.MISMATCH` (422). Otherwise the file goes to `scanning` and the `MalwareScanner` port is asked for a verdict: clean makes it `ready` and publishes `FilesEvent.FileReady` through the outbox; infected deletes the bytes, rejects the file with `rejection: malware` and answers `FILES.UPLOAD.MALWARE` (422); a pending verdict leaves it in `scanning`, and the `files.resolve-malware-scans` job asks again every minute, in batches of 500 across shards. An object GuardDuty could not scan (unsupported, access denied, a failed scan) is rejected like an infected one: the scan fails closed. Completing a ready file again returns it unchanged. A rejected file shows `rejection` (`mismatch` or `malware`).
4. `GET /v1/files/{fileId}/download-link` returns a five-minute link for a ready file (`FILES.FILE.NOT_READY`, 409, before that). `GET /v1/files/{fileId}` returns the metadata.
5. `DELETE /v1/files/{fileId}` removes the row and publishes `FilesEvent.FileDeleted` in one transaction, then aborts the multipart upload of a pending file and deletes the bytes.
6. The hourly `files.expire-abandoned-uploads` job deletes, on every shard, the intents still in `pending_upload` a day after their link expired, then any bytes and parts they got. It publishes nothing: no other service saw a file that never became ready.
7. Deleting an account (`DeleteAccount`) calls `files.user-data.erase.v1`: the files the user uploaded show the erased uploader, and `files.user-data.restore.v1` undoes it. The daily `files.purge-erased-uploaders` job puts the erased uploader in the rows once `FILES_ERASURE_GRACE_DAYS` (7) passes. The files belong to the tenant and stay.
8. With a `storage_gb` limit in the tenant's plan (billing's `CheckQuota`), an intent is refused with `BILLING.QUOTA_EXCEEDED` (403) when the ready files, the pending intents and the new size pass it; files sums the bytes itself, since billing's usage lags. The hourly `files.report-storage-usage` job sends billing the `storage_gb` of each tenant's ready files (one GB is 10^9 bytes, rounded up).
9. An intent may give `retentionDays` (1 to 3650): the file shows `deleteAfter`, and the hourly `files.delete-retained-files` job deletes it once that passes, in its tenant and like a deletion by hand (`FileDeleted`, then the bytes).
10. Another service stores a document it generated, such as the evidence of an agreement, through `files.documents.store.v1`: tenant, the person it is about, name, type, the bytes in base64 (at most 128 KiB, so the call fits the 256 KiB cap of the internal API) and its lock: `lockDays` (1 to 3650) or a `recordClass` (`accounting_book`, `accounting_support` and `agreement_evidence` keep ten years, by commercial law 962 of 2005 art. 28; `tax_record` six, the longest firmness term of tax art. 632), counted in calendar years. The bytes go to S3 with object lock in compliance mode until `lockedUntil`, so nobody, not even the account's root, deletes or overwrites that version before then; the `files-bucket` module creates the bucket with object lock on and no default retention. The row is `ready` at once, with the computed `sha256`, `lockedUntil`, its `recordClass` and a `deleteAfter` at the same moment, and `FileReady` goes out as for an upload. The bytes come from a service, so they skip the malware scan and the storage quota. The person is the actor, so the audit columns name them. `DELETE` answers `FILES.FILE.LOCKED` (409) until the lock ends, and the retention job deletes the file then. A move to another region copies the bytes without the lock; the locked version stays in the source bucket until its lock ends.

- `FILES_STORAGE` picks the storage: `s3` (the only value allowed in `dev`, `staging` and `prod`; the bucket comes from `files_access` in service-base) or `memory` (needs `FILES_LINK_SECRET`, at least 32 characters, and `FILES_PUBLIC_BASE_URL`).
- `files` follows the tenant directory and tenant moves like every service: the rows move with the tenant. A move between shards of one region leaves the bytes in the region's bucket. A move to another region takes them along through `FilesTenantMoveListener` and the `RegionFileCopier` port (`@platform/files`; `S3RegionFileCopier` copies inside S3 with `CopyObject`, `InMemoryRegionFileCopier` for tests). The source region's service copies the tenant's prefix (`<tenantId>/`) to the target region's bucket before each `sync` round and once more after `finalize` verifies the frozen rows, skipping what the target already holds with the same size. It deletes that copy when the move aborts, and deletes its own bytes when `cleanup` removes the source after the grace period or `erase` deletes the tenant; an erasure keeps the files under a compliance lock and indexes them in `<tenantId>/retained-records.json`. The bucket of each region is `<name_prefix>-files-<aws_region>-<account>`; service-base gives the components with `files_access` the other regions' buckets in `FILES_REGION_BUCKETS` and write access to them and their files KMS keys. A presigned upload still in flight when writes freeze lands in the source bucket and has to be repeated.
- `FILES_MALWARE_SCAN` picks the scanner: `none` (the default; every object is clean) or `guardduty` (needs `FILES_STORAGE=s3`), which reads the `GuardDutyMalwareScanStatus` tag GuardDuty Malware Protection for S3 writes on each object (`S3TagMalwareScanner`). The `files-bucket` Terraform module turns on that protection plan with `malware_protection`; staging and prod set `files_malware_protection = true`, and service-base then sets `FILES_MALWARE_SCAN=guardduty`.
- The storage event is the second trigger of step 3, for a client that uploads and never calls complete: the files bucket sends its events to EventBridge, and the rule `<name_prefix>-files-storage-objects` (messaging stack) writes each `Object Created` as the CloudEvents envelope of `files.storage.object-created.v1` (key and size) on the `files-storage` queue. No service sends that command; the queue policy lets only that rule write to it. `StorageEventsConsumer` takes the tenant and the file from the key (`<tenantId>/<fileId>`, anything else is ignored) and completes the upload in that tenant as step 3 does, without failing the delivery when the file is gone, done or rejected. Concurrent completions meet at the row version: the loser is retried and finds the file done. The `storage` worker of files consumes that queue. The in-memory storage sends no events, so locally only the client completes.

**Partner integrations** (the kit is built; no partner is wired yet)

`@platform/integrations` holds what a service needs to talk to a bank, a payroll operator or a tax authority. It has no Nest wiring, and each service composes the pieces for its partner:

- Codecs: `FixedWidthCodec` and `DelimitedCodec` encode and decode records from a `RecordLayout` of fields (text, digits, amount in minor units with a trailing sign, date). A fixed-width file uses CRLF lines. A delimited file follows RFC 4180. A value that does not fit raises `PLATFORM.INTEGRATIONS.FIELD_OVERFLOW` instead of being cut.
- Signing: `Jws` signs and verifies detached JWS with RS256, PS256, ES256 or HS256, and each key is pinned to its algorithm. `PgpCodec` is the port for OpenPGP files. `SandboxPgpCodec` is its local adapter, an HMAC-sealed armored envelope; a real OpenPGP adapter comes with the first partner that requires it.
- Exchange: `FileExchange` puts, lists, gets, moves and removes the files of a partner folder. There are three adapters, all held to one contract suite: `S3FileExchange` (`@platform/adapters-aws`) over the bucket that AWS Transfer Family serves by SFTP, `LocalDirectoryFileExchange` and `InMemoryFileExchange`. The local ones stand in for the partner sandbox.
- Windows: `ExchangeWindow` says whether an instant falls in a partner's window (opening and closing time in its time zone, weekdays, holidays). `ExchangeWindowJob` is a `ScheduledJob` that runs its work only inside the window.
- mTLS: `MtlsClient` calls a partner with a client certificate and the partner's CA pinned.

The `partner-exchange` Terraform module creates the SFTP server, the bucket, one user per partner jailed in `partners/<name>/` and signing in with SSH keys, and the policy a service attaches to read and write there.

**Electronic invoicing** (the port and its sandbox are built; no service issues yet)

`@platform/einvoicing` is how a service issues DIAN electronic documents through a technology provider:

- `ElectronicDocument` is a sale document or a payroll. Sale documents are invoices (also for export and contingency), the POS equivalent document, credit and debit notes, and the support document and its adjustment. A payroll is an employee's payroll or its adjustment. The enum values are the DIAN type codes, and amounts are whole minor units of pesos.
- `ElectronicDocuments.check` refuses before sending what any provider would refuse: a number that is not a prefix plus a consecutive, a NIT that is not digits, amounts that do not add up, a repeated tax, a non-VAT tax on a support document, or a reference missing from a correction or present on anything else.
- `ElectronicDocuments.code` computes the unique code as a SHA-384 of the fields in the order of the technical annex, with pesos to two decimals and the date and time in Colombia (UTC-5). It is the CUFE of an invoice, signed with the technical key of the numbering resolution, or the CUDE of a note or equivalent document, the CUDS of a support document (seller before issuer) and the CUNE of a payroll, all signed with the software PIN. `codeInput` gives the text before hashing, to compare with a provider.
- `ElectronicInvoicing` is the provider port. `submit` returns the `Submission` (code, DIAN status, messages), and a DIAN rejection is a status, not an error. A type and number already submitted answers as the first time. The same number with other content is `PLATFORM.EINVOICING.DOCUMENT_CONFLICT`, and a provider that does not take the document is `PROVIDER_UNAVAILABLE`, the only retryable code. `find` follows a document DIAN left pending.
- `SandboxElectronicInvoicing` stands in for the provider and DIAN. It accepts at once and rejects a correction whose referenced document it never accepted. One contract suite, `runElectronicInvoicingContract`, holds every adapter to the same behaviour.

A real provider adapter comes with the first service that invoices Colombian customers, together with the issuer's NIT, resolution, technical key and PIN, which are secrets of that service.

**Customer payments** (the port, its sandbox and the Wompi adapter are built; no service takes payments yet)

`@platform/payment-gateway` is how a service takes payments from its end customers. `billing` charges only the SaaS tenant, through its own `PaymentProvider`.

- `PaymentGateway` creates a payment from an `IntentRequest`. The request carries the caller's reference as idempotency key, whole minor units, the customer's email, a `PaymentMethod` (card token with installments, Nequi phone, PSE bank and legal id, Daviplata, the Bancolombia button or Bre-B), a redirect URL, `captureLater` (cards only) and the customer's acceptance of the gateway's terms.
- `find` reads a payment. `capture` takes all or part of an authorized card. `void` cancels an authorized card, or an approved one with nothing refunded. `refund` returns part or all of an approved payment, once per refund reference. `verify` checks a notification's checksum and reads the payment it reports.
- Most methods settle later: a payment is `Pending`, with an `actionUrl` for the bank or wallet page, until the notification or `find` says how it ended. A decline is a status, not an error. A repeated reference returns the same payment, or `DUPLICATE_REFERENCE` when the amount or method differ. Only `GATEWAY_UNAVAILABLE` is retried.
- `SandboxPaymentGateway` mirrors a Colombian gateway's sandbox. Cards end at once. Every other method waits for `complete`. Fixed tokens, phones, banks and legal ids approve or decline, and each change leaves a signed notification.
- `WompiPaymentGateway` calls the Wompi API:
  - Each payment is signed with the SHA-256 integrity signature (reference, amount, currency, integrity secret) and carries both acceptance tokens, which `terms` reads from `/merchants/info`.
  - A repeated reference is looked up by reference.
  - Events are verified with the SHA-256 of their listed properties, timestamp and events secret.
  - Wompi charges on approval and its API has no refunds, so `capture`, `refund`, `captureLater` and Bre-B are `UNSUPPORTED` there.

**Approvals (maker-checker)** (the library and its tables are built; no service asks for approvals yet)

`@platform/approvals` holds an action until enough people approve it:

- `ApprovalPolicy` sets tiers per action. From an amount up, a tier needs a number of distinct approvers who hold a permission. A role's limit is the permission of the highest tier it can approve. A tier with zero approvers lets the action run at once.
- `Approvals` is the flow for the tenant in scope:
  - `request` opens the request with the maker, the subject, the amount and the payload the action runs with.
  - `approve` adds an approval, and the request is `Approved` once it has enough.
  - `reject` ends it at the first rejection.
  - `cancel` is for the maker only.
  - `expireDue` expires the requests that ran out of time; a service runs it from a job.
  - `executed` records that the action ran, so it never runs twice.
- The maker never decides on their own request, each approver counts once, and an expired request takes no decision. The errors are public (`PLATFORM.APPROVALS.*`), so the service shows them.
- The action itself belongs to the service: when a decision returns `Approved`, it runs the action, usually as a saga, and then calls `executed`.
- `TypeOrmApprovalRequests` keeps the requests in `approval_requests` of the service's shards with RLS. A decision is saved only at the version it was read, so of two approvers deciding at once the second gets `CONCURRENT_CHANGE` and reads again. A service opts in with `ApprovalTables`.

**Event analytics** (the library, its AWS adapters and the `event-analytics` module are built; no service records events yet)

`@platform/analytics` is for events that arrive by the million, such as player heartbeats or video plays. `reports` projections serve business reports and are not built for this volume.

- `EventRecorder` buffers `AnalyticsEvent`s in the process and writes them through the `EventBatchWriter` port as one newline-delimited JSON batch per event name and UTC day. The path is `events/name=<event>/dt=<yyyy-mm-dd>/<batch id>.ndjson`. It flushes when the buffer is full and when asked. A batch the lake refused stays buffered (`STORE_UNAVAILABLE`, retryable).
- `AnalyticsQueries.count` counts the events of one name and tenant in `[from, to)` per hour or day, optionally per attribute value.
- Adapters:
  - `InMemoryEventLake` and `InMemoryAnalyticsQueries` serve `local` and tests, and read the same batch files.
  - `S3EventBatchWriter` (`@platform/adapters-aws`) puts each batch in the events bucket.
  - `AthenaAnalyticsQueries` runs the statement from `AthenaEventSql`. Values go as execution parameters, and only the `dt` partitions of the range are read. It polls until the query ends and reads every result page. A failed, cancelled or late query is `QUERY_FAILED`.
- The `event-analytics` Terraform module creates the events and results buckets, the Glue table with partition projection on `name` and `dt` (no crawler), and an Athena workgroup with its result location, encryption and per-query scan limit enforced.

**Waiting room** (the library and its Valkey line are built; no service runs a sale yet)

`@platform/waiting-room` puts a virtual queue in front of a flash sale:

- `WaitingRoom.join` takes the visitor's place from the shared `QueueLine`, in order of arrival. A visitor who joins again keeps their place. They get a signed ticket.
- From `opensAt`, the room admits `initialAdmissions` places and then `admitPerSecond`, the rate the backend can take. Admission is a function of time, so no job moves the queue and every node answers the same.
- `check` reads the ticket without a lookup. It answers how many are ahead and the wait, or, once the place is admitted, a pass valid for `passTtlMs`.
- The sale endpoint calls `verifyPass`. Tickets and passes are HMAC-signed with a secret of the service, so a forged, altered or foreign one is refused (`INVALID_TICKET`, `INVALID_PASS`, `PASS_EXPIRED`).
- `ValkeyQueueLine` gives places with one Lua script (`INCR` the room, remember the visitor). The room id is a hash tag, so a room lives in one cluster slot. `InMemoryQueueLine` serves `local` and tests, and both pass one contract.

**Holds with expiry** (the library and its adapters are built; no service sells seats yet)

`@platform/holds` keeps a scarce unit (a seat, stock, funds) for one buyer while they pay, and then takes it for good:

- `Holds.hold` locks every unit of the request for the buyer, or none, for one second to one hour. A unit another buyer holds is `UNIT_HELD`, a unit already sold is `UNIT_TAKEN`, and asking again for units the buyer holds extends the hold.
- The locks live in the `UnitLocks` port, where they expire on their own: an abandoned checkout frees its units without a job. `ValkeyUnitLocks` keeps one key per unit with `PX`, and each call is one Lua script, so the units are locked together. The tenant and the resource are a hash tag, so a showtime lives in one cluster slot.
- `Holds.confirm` checks the buyer still holds every unit (`HOLD_EXPIRED` otherwise), takes them for the owner record in the `UnitClaims` port and drops the locks. `TypeOrmUnitClaims` writes one row per unit in `unit_claims`, under a unique index on tenant, resource and unit. If a hold ran out while its buyer paid and another buyer confirmed first, the index lets one of them win and the other gets `UNIT_TAKEN`.
- `Holds.availability` tells each unit's state (`free`, `held`, `taken`) for a seat map, and `Holds.free` gives back the units of a cancelled booking. `HoldTables` gives a service the entity and the migration. The in-memory adapters serve local runs and tests, and both pairs pass one contract per port.

**Places and time zones** (the library and its adapter are built; no service stores places yet)

`@platform/places` keeps the countries, regions, cities and venues of a tenant, each with an IANA time zone and, when known, its coordinates:

- `PlaceDirectory.save` checks the name, the ISO country code, the zone and the coordinates (`INVALID_PLACE`, `UNKNOWN_TIME_ZONE`). `children` lists the places under a parent, and `near` finds the places within up to 500 km of a point, closest first, optionally of one kind.
- `PlaceTimes` turns a UTC instant into the date and time of a zone and back. Times are stored in UTC; a local time that falls in a DST gap moves forward, and one that happens twice takes the earlier instant.
- `TypeOrmPlaceStore` keeps `places` in the tenant's shard. "Near me" uses the `cube` and `earthdistance` extensions: `earth_box` narrows the rows through a GiST index on `ll_to_earth`, and `earth_distance` keeps those inside the radius and orders them. PostGIS is not used: it has no arm64 image, and a sphere is precise enough for a radius search. `PlaceTables` gives a service the entity, the migration and the extensions its database needs. `InMemoryPlaceStore` serves local runs and tests, and both pass one contract.

**Compliance screening** (the library and its local adapters are built; no service onboards regulated customers yet)

`@platform/compliance` gives a regulated service the SARLAFT checks: list screening, identity verification and transaction monitoring.

- `SubjectScreening.screen` checks a person or company against the sanctions and PEP lists through the `ScreeningProvider` port and gives one verdict: `match` (the same document number, or a name scoring 0.97) blocks, `possible_match` (0.85) goes to a compliance officer, `clear` lets it through. `NameMatcher` compares names word by word with Jaro-Winkler, without accents, case or order, so "BUSTAMANTE, Ramiro Alfonso Quintero" matches its listed form and a shortened name scores a little lower. `WatchlistScreeningProvider` screens against lists the service holds itself (the OFAC, UN and local PEP files) and serves local runs.
- `IdentityVerification` is the port to a KYC provider: `start` gives the page where the customer shows the document and their face, and `find` reads the outcome. `ScriptedIdentityVerification` decides sessions by hand for local runs and tests.
- `TransactionMonitor.check` runs `MonitoringRule`s on each movement of a customer, with the customer's recent movements from the `TransactionHistory` port, and records it. `MonitoringRules` builds the usual ones: cash at a threshold (the UIAF report from COP 10,000,000), cash split under it inside a window, a high-risk country and too many movements. An alert goes to the officer, who decides on a suspicious operation report.

**Media pipeline** (the library, its local adapters and the CloudFront signer are built; no service streams video yet)

`@platform/media` turns uploads and live feeds into adaptive streams and controls who plays them:

- `EncodingLadder.for` gives the renditions of a source: H.264 and AAC from 1080p down to 360p, never above the source, with the source's aspect ratio.
- `MediaTranscoder` is the port to the transcoder (MediaConvert in AWS): a job writes CMAF segments for every rendition and the audio under one prefix, encrypted when it has a content id. `StreamingManifests` writes the HLS multivariant and media playlists and the DASH manifest over those same files, so a video is stored once for both. `MediaConvertTranscoder` (`@platform/adapters-aws`) runs one CMAF group that writes the segments and its own `master.m3u8` and `master.mpd`, with SAMPLE-AES under the title's static key when it is encrypted.
- `ContentKeys` is the DRM key exchange (SPEKE): `DerivedContentKeys` derives each title's key id, key and IV with HKDF from one master secret, for clear-key and HLS AES-128 playback. A commercial DRM service adds the Widevine, FairPlay and PlayReady licenses.
- `PlaybackAccess.grant` opens every file under a prefix for at most a day with cookies on the media domain. `CloudFrontPlaybackAccess` signs CloudFront cookies with a custom policy; `SignedPlaybackAccess` signs HMAC cookies and checks them for local runs.
- `LiveIngest` is the port to live channels (MediaLive and MediaPackage, or IVS): a channel takes an encoder's RTMP or SRT push with a stream key that can be rotated, and publishes under its playback prefix. `InMemoryLiveIngest` serves local runs and `IvsLiveIngest` runs a standard low-latency IVS channel, with the protocol as a tag and the stream key read from IVS.
- The `media-pipeline` Terraform module creates the media bucket (`uploads/` that expire, `videos/` that CloudFront reads), the on-demand MediaConvert queue, the role MediaConvert assumes, and `service_policy_json` for the service that transcodes and runs live channels.

**Regulatory reports** (the library is built with DIAN format 1001; no service files reports yet)

`@platform/regulatory-reports` generates the files regulators take, in the version of the reported year:

- `DianFormats` holds each version of a DIAN exogenous information format as data: its fields with kind (code, text, amount), length and whether required, the key that cannot repeat, the fields summed in the total and the reported years it covers. `forYear` picks the version of a year, so a correction of an old year is generated in the old version.
- `DianExogenousReport.render` checks every row against the definition (required fields, digits without separators, Latin-1 text, a unique key) and writes the ISO-8859-1 XML with the `Cab` header, split into files of 5,000 records with consecutive submission numbers, named `Dmuisca_<concept><format><version><year><number>.xml` with the sending year and time of Bogota.
- `UiafFormats` holds each UIAF annex as data (record length, field positions and kinds) and `UiafFlatReport.render` writes the fixed-width SIREL file of a month: a header with the entity code, cutoff and count, one numbered record per transaction and a trailer, every record padded with `X` to the annex length, CRLF lines in Windows-1252. A month without transactions is a header and a trailer with a zero count.

**Scheduled jobs**

```ts
@Injectable()
export class AdvanceDunningJob extends ScheduledJob {
  readonly name = BillingJob.AdvanceDunning;
  readonly schedule: JobSchedule = { kind: JobScheduleKind.Interval, everyMs: 60 * 60_000 };
  override readonly exclusive = true;
  override async run(context?: JobContext): Promise<void> { ... }
}
```

- A job extends `ScheduledJob` (`@platform/kernel`) with an enum name, a schedule (`Interval` with optional jitter, or `Cron` in UTC) and a timeout. `@platform/scheduling` runs it in the worker, in AWS (always-on Fargate worker) and locally.
- An `exclusive` job takes the `JobLock` (Valkey in deployed environments, in process locally), so two instances never run it at once.
- Each run emits metrics and a span with its `traceId`. A run that ran, succeeded or failed, is kept in the `job_runs` table of the service catalog with its trigger (`schedule` or `manual`), result, times, failed items and error; a run skipped for the lock is not kept. `TypeOrmJobRunLog` writes it and drops the runs older than 30 days on each write; writing it never fails the run. Without a database, `InMemoryJobRunLog` keeps the latest 1000.
- `JobRunner.runManually(name)` starts a run an operator asked for without waiting for it and marks it `manual`; it returns `false` while a run of the job is in progress. `JobRunner.jobs()` lists the registered jobs.
- Built jobs: billing period close and dunning; identity purges, partition rotation, lookup sweep, API key usage flush and tenant-move clean-up; notification purges and delivery retries; reports expiry, backfill and purge; tasks purges.
- Every service answers `<service>.jobs.list.v1`, `<service>.jobs.runs.v1` and `<service>.jobs.run.v1`, declared with `defineScheduledJobRpcs` in its contract and registered by the runtime (`ScheduledJobRpcsModule`) from its `JobRunner` and `JobRunLog`. `run` starts the job without waiting and answers `started`, `already_running` (in the process that answered) or `unknown_job`. The same contract declares `<service>.jobs.long-list.v1`, the latest 50 long jobs newest first with their state, progress, attempts and last error but not their payload or checkpoint, which may hold business data, and `<service>.jobs.long-cancel.v1`, answered from `LongJobs.recent` and `LongJobs.cancel`.
- `backoffice-api` exposes them: `GET /v1/jobs` lists the jobs of every service with their schedule and latest run (a service that does not answer is marked unavailable), `GET /v1/jobs/{service}/{job}/runs` reads the latest 50 runs, and `POST /v1/jobs/{service}/{job}/run` (`SuperAdmin` only, with a reason that goes to the log with the operator) starts a manual run. `GET /v1/jobs/{service}/long` lists the long jobs of a service and `POST /v1/jobs/{service}/long/{jobId}/cancel` (`SuperAdmin` only, with a reason that goes to the log) cancels one.
- The backoffice microfrontend shows them at `/backoffice/jobs` (operations readers; in live mode the company list links to it): the jobs of every service with their schedule and latest run, and at `/backoffice/jobs/:service/:job` the runs of one with a Run now button for a super admin that asks for the reason. `/backoffice/long-jobs/:service` shows the long jobs of the service chosen at the top, with their progress, and a Cancel button for a super admin on a queued or running one.
- One-off jobs run once at a given time, such as a reminder or the end of a trial: `OneOffJobs.scheduleOnce({ kind, at, payload, key? })` keeps them in the `one_off_jobs` table of the service catalog (`TypeOrmOneOffJobs`; in memory without a database), and a provider that extends `OneOffJobHandler` runs the jobs of its `kind`. Scheduling again with the same `key` while the job is pending moves it, and `cancel(key)` drops it. `scheduling.dispatch-one-off-jobs` hands out the due jobs every 30 seconds in one process at a time; a failure is retried after 1, 2, 4… minutes up to one hour and given up after 5 attempts (logged and counted as a failed item), a kind without a handler fails at once, and finished jobs are purged after 30 days. A job runs at least once, so its handler tolerates running again.
- Long jobs last minutes or hours, such as a nightly batch, a statement run or a report: `LongJobs.start({ kind, payload, key? })` queues one in the `long_jobs` table of the service catalog (`TypeOrmLongJobs`; in memory without a database) and returns its id, or the id of the queued or running job with the same `key`. A provider that extends `LongJobHandler` runs the jobs of its `kind` with a `LongJobContext`: `report({ done, total }, checkpoint?)` saves the progress and where a new attempt resumes, `checkpoint` holds the one the last attempt saved, and `signal` aborts on cancellation or shutdown. `scheduling.run-long-jobs`, every 10 seconds in every process that runs jobs, refreshes the heartbeat of the jobs that process runs, aborts those whose cancellation was asked, and claims new ones up to `longJobConcurrency` (1 by default) with `FOR UPDATE SKIP LOCKED`, so two workers never take the same job. A job runs outside that tick, so it is not bound by the tick's timeout. A failed attempt goes back to the queue and resumes from its checkpoint, up to 5 attempts; a job whose heartbeat is 2 minutes old lost its worker and is claimed again; a stopping worker puts its jobs back in the queue; `cancel(jobId)` ends a queued job at once and a running one at its next heartbeat. Finished jobs are purged after 30 days. The work between two checkpoints may run twice.
- A job started with `placement: LongJobPlacement.Task` runs in its own ECS task on Fargate, for work that needs more memory or more time than a worker has (Fargate offers no GPU). The worker claims it as any other job, dates its heartbeat 8 minutes ahead (`LongJobTasks.START_MS`) and calls `LongJobTasks.launch`; `EcsLongJobTasks` sends `RunTask` on Fargate with the job id in `LONG_JOB_ID`, configured by `LONG_JOBS_TASK_DEFINITION`, `LONG_JOBS_CLUSTER`, `LONG_JOBS_SUBNETS` and `LONG_JOBS_SECURITY_GROUPS` (all four or none). The task starts with `ServiceBootstrap.longJob`, which runs no timers or queues, adopts the running job with `LongJobRunner.adopt`, keeps its heartbeat until it settles and exits. A launch that fails puts the job back in the queue and is logged; a task that never starts lets the heartbeat go stale and the job is claimed again. Without `LongJobTasks` configured, a task job runs in the worker. A job whose process kept stopping is given up after 5 attempts. A service turns the task on with `long_jobs = { cpu, memory, files_access }` in its service-base tfvars: service-base adds the `long-job` component with its own role and security group and gives the API, realtime and workers on Fargate `ecs:RunTask` on the `<prefix>-<service>-long-job` family in the cluster, `iam:PassRole` on the two roles of that task and the four variables; the service stack registers the task definition, whose container `long-job` runs `long-job.mjs` with the environment and secrets of every Fargate task.

**Feature flags**

- `@platform/flags`: a `FlagStore` holds rules (`FlagRule`) and `FlagEvaluator` turns them on by tenant, plan, user, group and rollout percentage. The platform runtime registers `FlagsModule` in every service. `FLAGS_STORE` selects the store: `config` reads the rules from `FEATURE_FLAGS`, `memory` is for `local` and tests, and `database` reads the `feature_flags` table of the service catalog.
- With `database`, `DatabaseFlagStore` reads the rules through the `flags` namespace of `CacheAside` (Valkey outside `local`) for a minute at most. `put` and `remove` write `TypeOrmFlagRules` and then invalidate the namespace, so every instance sees the change on its next read; with the cache down it reads the table. A stored rule replaces the `FEATURE_FLAGS` rule of its flag, which stays as the default. A service keeps at most `FlagRules.MAX_RULES` (200) rules.
- Flags are the `FeatureFlag` enum of the contracts. Identity resolves the user's flags into the access grant, a route requires them with `Access.authenticated({ flags: [FeatureFlag.NewReports] })` and the front reads them from the session to show or hide a microfrontend.
- A rule may carry a `variant`, the value of a flag that is more than on or off. `LogLevelFlagJob` (`flags.apply-log-level`, every 30 seconds in every instance, not exclusive) reads the `log-level` rule and sets `LogLevelOverride`, which `StructuredLogger` reads on every log: when the rule is on, its `variant` (`debug`, `info`, `warn` or `error`) is the level of the tenants it names, or of the whole service when it names none, and a tenant level wins over the service level. Its users, groups, plans and rollout do not apply. A rule that is off, missing or with an unknown level leaves `LOG_LEVEL`; each change is logged once. A process without its own timers (`SchedulingMode.External`) changes the level when its scheduler runs the job.
- Each contract declares `<service>.flags.{list,put,remove}.v1` with `defineFeatureFlagRpcs`, and the runtime answers them from the `FlagStore` (`FeatureFlagRpcsModule`). The list gives every rule with its source (`configured` from `FEATURE_FLAGS`, `stored` by an operator) and whether the service is editable; only a service with `FLAGS_STORE=database` stores and removes rules, and any other answers `read_only`. A new flag past `FlagRules.MAX_RULES` answers `limit_reached`.
- `backoffice-api` exposes them: `GET /v1/flags/{service}` lists the rules of a service, `PUT /v1/flags/{service}/{flag}` stores one and `POST /v1/flags/{service}/{flag}/remove` removes the stored one, so the configured rule applies again. Both changes are `SuperAdmin` only, with a reason that goes to the log with the operator and the rule.
- The backoffice microfrontend shows them at `/backoffice/flags` (operations readers; in live mode the company list links to it): a chip per service, and at `/backoffice/flags/:service` its rules with their targets, variant and source. In a service with `FLAGS_STORE=database` a super admin adds or edits a rule and removes a stored one, each with a reason; any other service shows its rules read-only.
- `OpenFeatureFlagProvider` serves the same rules to code that speaks OpenFeature: `FlagsModule` sets it as the process's provider when the application starts, so `OpenFeature.getClient().getBooleanValue(flag, false, { targetingKey: userId, tenantId, plan, groups })` answers like `FlagEvaluator`. A boolean is whether the rule applies (`TARGETING_MATCH`, `SPLIT` or `DISABLED`); a string, number or object is the rule's `variant` while it applies and the client's default otherwise. A flag without a rule, a context without `targetingKey` or a variant of another type gives the client its default with the OpenFeature error code. The provider is one per process, so a process that hosts several services shares it.

**Signing and encryption keys** (built; the webhooks service seals its secrets with it)

- `@platform/keys` holds what access tokens do not cover: tokens other services or devices check offline, and fields encrypted with a key per tenant. The private and root keys stay in AWS KMS; the emulator and the tests use local keys.
- `TokenSigner` signs claims as a compact ES256 JWT with the key's `kid`, and `publicKeys()` returns the public JWKs to publish or to load into a reader. `SignedTokenReader` checks a token offline with those JWKs: ES256 only, a known `kid`, a valid signature, and `nbf` and `exp` (seconds) when present; anything else reads as `null`. Uses: the QR code of a cinema ticket the door scanner checks without a network, a playback token.
- `LocalTokenSigner` holds a P-256 key from a private JWK. `KmsTokenSigner` (`@platform/adapters-aws`) signs with an `ECC_NIST_P256` KMS key: `Sign` with `ECDSA_SHA_256` returns DER, which `TokenSigner.p1363FromDer` turns into the 64-byte `r || s` that JWS requires. The `kid` is the KMS key id and the public key comes from `GetPublicKey`, read once.
- `FieldCipher` encrypts single fields (an identity number, a document reference) with envelope encryption: AES-256-GCM under a data key issued by the `KeyManagement` port for a context, usually `{ tenant, purpose }`. The context is authenticated twice: it is the associated data of the field and it binds the data key, so a value sealed for one tenant does not open for another. The sealed form is `k1.<wrapped key>.<iv>.<ciphertext and tag>`.
- A data key encrypts new values for five minutes (`REUSE_MS`), and an unwrapped one stays in memory as long, at most 1,000 of each, so KMS is not called for every field. Concurrent calls that need the same key share one request.
- `BlindIndex` makes a sealed field searchable by equality: the index of a value is an HMAC-SHA256, truncated to 16 bytes, under a key derived with HKDF for the tenant and the field, stored next to the sealed value. Values are normalized (NFKC, trimmed, single spaces, lower case) before the HMAC. The service's index key is one data key, created once with `BlindIndex.newWrappedKey`, kept wrapped in its config and unwrapped by `KeyManagement` at start-up, so the same value has different indexes in two tenants and the index leaks only equality.
- `KmsKeyManagement` issues data keys with `GenerateDataKey` on a symmetric KMS key and unwraps them with `Decrypt` pinned to that key, with the context as the KMS encryption context. A key policy can therefore limit `kms:Decrypt` by `kms:EncryptionContext:tenant`, and CloudTrail records which tenant each call served. `LocalKeyManagement` wraps with AES-256-GCM under a root key from config.
- In AWS each service asks for its keys with `keys = { data = true, signing = true }` in its `service-base` tfvars: a symmetric key for the data keys and an `ECC_NIST_P256` key for signing, created with the `kms-key` module. Every component but `migrate` gets only the KMS actions its key needs; every component, `migrate` included since it validates the same configuration, gets `KEYS_DATA_KEY_ARN` or `KEYS_SIGNING_KEY_ARN`.
- A service that encrypts fields spreads `KeysConfig.shape` into its config schema and calls `KeysConfig.check`: outside `local` it needs `KEYS_DATA_KEY_ARN` and refuses `KEYS_LOCAL_ROOT_KEY`. `AwsModule` registers `KmsKeysFactory`, which builds the KMS adapters for the key a service names.
- A value that does not open (malformed, altered, or of another context) raises `PLATFORM.KEYS.UNREADABLE_SEALED_VALUE`; a signature KMS returns that is not P-256 DER raises `PLATFORM.KEYS.MALFORMED_SIGNATURE`.

**Webhooks and signatures**

- **Incoming webhooks** (built): a route declares `access: Access.signed('<source>')` and is authenticated by that sender's signature instead of a token. The service declares each sender in `HttpModule.forRoot({ webhookSources })`: its name, its `SignatureScheme` (`StandardWebhooksScheme`, or `HmacSha256Scheme` with the provider's headers and encoding), its secrets (two during a rotation) and its tolerance in seconds. `SignatureVerifier` in `@platform/webhooks` checks the signature over the raw body, which `JsonBodyPolicyMiddleware` keeps, that it was signed within the tolerance of now, and that its message id was not accepted before, through a `ReplayGuard` (`ValkeyReplayGuard` across processes, `SET NX PX` for twice the tolerance). Any failure answers `PLATFORM.AUTH.UNAUTHENTICATED`, without saying which check failed. A signed route takes no bearer token and no `idempotencyKey`: the message id already removes the repeats. A service whose contract names a sender it does not declare, or that declares senders without a `ReplayGuard`, refuses to start. `webhookSources` also takes a factory (`inject` and `useFactory`) to read the secrets from the configuration, and `replayGuard` names the guard's token, such as `ValkeyReplayGuard`. A signed route runs in the tenant its body's `tenantId` names: the signature vouches for it. Billing declares the payment provider; the Dart generator skips signed routes, since only their sender calls them.
- **Outgoing webhooks** (`backend/apps/webhooks`, built): a tenant registers its endpoints through `/v1/webhooks/endpoints` with `webhooks:manage` and the plan's `webhooks` feature. `webhooks:manage` is an administrative permission, so it requires a second factor, since an endpoint sends the tenant's events outside the platform. An endpoint has an HTTPS address, the event types it receives (`WebhookEventType`) and a signing secret in the Standard Webhooks `whsec_<base64>` form, of 32 random bytes, shown only when it is created or rotated. `EndpointUrlPolicy` refuses addresses without HTTPS, with a user or password, on a local name (`localhost`, `.local`, `.internal`, a name without a dot), on a private, loopback, link-local, shared, documentation or reserved IPv4 range, or on an IPv6 literal. The endpoints live in `webhook_endpoints` in the tenant's shard, under row security, and move with the tenant. Their secrets are sealed with `FieldCipher` under the context `{ tenant, purpose: webhook-secret, endpoint }`, because the service must read them again to sign: with the service's KMS data key (`keys = { data = true }`, `KEYS_DATA_KEY_ARN`) in the deployed environments and `KEYS_LOCAL_ROOT_KEY` in `local`. A tenant has at most `WebhooksLimits.endpointsMax` (20). Rotating the secret keeps the previous one signing for `WebhooksLimits.previousSecretHours` (24), so a delivery carries both signatures until the receiver switches. Deliveries: webhooks consumes the tasks and files events from the `webhooks-events` queue and records, in the same transaction, one pending row in `webhook_deliveries` for each active endpoint of the tenant subscribed to the event (`task.created`, `task.updated`, `task.deleted`, `file.ready`, `file.deleted`). The row is unique per endpoint and message id, so a repeated message records nothing new. Its body follows Standard Webhooks, `{ type, timestamp, data }` with the public type and the event payload, and it moves with the tenant. The exclusive `webhooks.send-deliveries` job runs every 5 seconds, takes up to 100 due rows from each shard in a maintenance pass and posts each one with `webhook-id` (the delivery id, the same on every attempt), `webhook-timestamp` and `webhook-signature`, signed by `StandardWebhooksScheme.sign` with every secret the endpoint signs with, so two during a rotation. `HttpsWebhookSender` resolves the host inside the socket's own lookup and refuses the connection unless every resolved address is public, IPv6 included, so a name that points inside the network is caught at the address actually connected to. It does not follow redirects and gives up after 15 seconds. Only a 2xx delivers. Otherwise the row waits the next step of the Svix schedule (5 seconds, 5 minutes, 30 minutes, 2, 5, 10 and 10 hours) and fails after the eighth attempt. Each row keeps its attempts, last status and last error, and `GET /v1/webhooks/endpoints/{endpointId}/deliveries` lists the latest 50. `POST /v1/webhooks/endpoints/{endpointId}/deliveries/{deliveryId}/replay` sends a failed delivery of an active endpoint again: it is pending at once with the whole schedule ahead, and keeps its id and body, so a receiver that did process it recognizes the `webhook-id`; a pending or delivered one answers `WEBHOOKS.DELIVERY.NOT_FAILED` and a disabled endpoint `WEBHOOKS.ENDPOINT.DISABLED`. An endpoint whose deliveries have all failed for 5 days, with no success between them, is disabled, as Svix does, and its pending rows are abandoned. Enabling it again forgets the failures. A delivery goes out at least once: a receiver deduplicates by `webhook-id`. The `webhooks` microfrontend (`mf_webhooks`) manages the endpoints with the same rule as the API (`webhooks:manage`, the `webhooks` feature and a second factor within the step-up window): it registers one and shows its secret once, rotates the secret after a confirmation, enables a disabled endpoint, removes one and lists the latest deliveries, where a failed one is sent again. The contract has no route for one endpoint, so the detail finds it in the list.

## Notifications

The `notifications` service handles every channel with a single entry point: `notify(userId, NotificationType.SecurityNewDeviceLogin, data)`. The type defines the criticality; the user's preferences define the channels. Security alerts always go out by email and push.

**Email**

- `EmailSender` port; SES adapter on AWS and on the emulator, in memory in tests and `local`.
- Terraform configures the domain, DKIM, SPF, DMARC and a configuration set that sends SES events to the bus.
- Versioned templates with React Email or MJML, with i18n and preview.
- Security emails without tracking. Bulk emails with one-click `List-Unsubscribe`, a Gmail and Yahoo requirement.
- Automatic suppression list for bounces and complaints.

**Record of each email** (`email_messages` and `email_events`)

| Event                                                      | Source                                                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Sent, delivered, bounce, complaint, reject, delivery delay | Provider events                                                                          |
| Opened (first time and count)                              | Tracking pixel. Apple Mail downloads it automatically, so it is an approximate indicator |
| Click                                                      | Tracked links                                                                            |

Each record stores tenant, user, template and version, recipient, provider id, `traceId` and the dates of each event. When an email is closed is outside what an email client reports. Retention is configurable.

**Push from our own server**

- Direct connection to APNs (iOS and macOS, `.p8` token over HTTP/2), FCM HTTP v1 (Android, a service account) and Web Push with VAPID and `aes128gcm` encryption (browsers). No intermediaries such as OneSignal. `NOTIFICATIONS_PUSH_SENDER=providers` routes each device by its platform; a provider without its keys, and Windows or Linux, is skipped.
- On mobile, the operating system requires going through APNs or FCM. With the app open, WebSocket is used.
- Push tokens tied to `devices`. When the provider answers that a token is no longer registered, notifications calls `identity.devices.drop-push-token.v1`, which removes it only if the device still holds it.
- A provider failure fails the delivery so the retry job sends it again; the providers collapse the repeated push by the notification id (`apns-collapse-id`, the Android tag).
- A Web Push token is the browser's subscription as JSON; only the browsers' push services are called (`webPushHosts`), and a subscription pointing elsewhere is dropped.
- Keys: `NOTIFICATIONS_APNS_KEY`, `_KEY_ID`, `_TEAM_ID`, `_TOPIC` and `_URL` (the sandbox for development builds); `NOTIFICATIONS_FCM_SERVICE_ACCOUNT`; `NOTIFICATIONS_WEB_PUSH_VAPID_KEY` (the public key derives from it) and `_SUBJECT`. The secrets are created outside the stack and mapped in the `secrets` of the notifications tfvars; until then the deployed environments keep `none`.
- Device-approval wake: identity calls `notifications.push.wake-device.v1` with the device as its push target (`IDENTITY_MAILER=notifications`; memory and console only log it). notifications sends that one device a push of kind `device_approval` in the user's language, with no inbox entry and no delivery row. A failed wake is logged and does not fail the sign-in, because the app also pulls its approvals when it opens.
- Every push carries `notificationId` and `kind` in its data, and an inbox notification also carries `tenantId`, `userId` and `deliveryId`. The app reports `delivered` and `opened` to the public `POST /v1/notifications/push-receipts`, which runs in the background without a session. Only the first report of each event counts (`delivered_at`, `opened_at` on `notification_deliveries`), an opened push counts as delivered, and an unknown tenant or delivery answers the same 204.
- Web: a browser that signs in with a second factor registers as a device with a non-extractable WebCrypto P-256 key kept in IndexedDB. From the notification preferences the person turns push on: the app reads the VAPID public key from the public `GET /v1/notifications/push/web-key` (null while Web Push has no keys), subscribes through the service worker `push_sw.js` and saves the subscription with `PUT /v1/me/devices/current/push-token`. The service worker shows each push and reports `delivered` and, on a click, `opened`.
- Not built yet: token registration and receipts in the mobile app.
- The MFA push opens the verifier app on the code screen.

**Real time: Socket.IO and SSE**

Real time runs on Fargate behind CloudFront and its WAF. In deployed environments the `realtime` component of `notifications` serves it: the same image as its API, deployed apart and reached only by the streaming routes. Two channels are fed by the same per-user Valkey stream:

| Channel                         | Direction        | Use                                                                                                   |
| ------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| Socket.IO (`@WebSocketGateway`) | Bidirectional    | Screens that send and receive: collaboration in tasks, confirmations, presence                        |
| SSE (`@Sse()`)                  | Server to client | Notifications, job status, MFA code. It is plain HTTP, goes through proxies and reconnects on its own |

- Authentication with the bearer token in both: the Socket.IO handshake and the SSE request (`GET /v1/notifications/stream`, which the front reads with `package:http`).
- Horizontal scaling through the per-user stream, not the Socket.IO adapter. The transport is WebSocket only, so the load balancer does not need sticky sessions.
- Recovery after an outage: SSE with `Last-Event-ID` and Socket.IO with `auth.lastEventId` replay the latest frames of the stream, so an MFA code arrives even if the connection dropped.
- `notifications` decides what to send; `realtime` only delivers. Business code publishes through `RealtimePublisher`.
- Broadcast topics: `RealtimePublisher.broadcast(tenantId, topic, frame)` appends to the channel `topic:<tenant>:<topic>` of the same stream, for what many viewers follow, such as a showtime's seat map or a live chat. A connection follows up to ten topics next to its own stream, with `?topics=a,b` on SSE or `auth.topics` on Socket.IO, if the `TopicAuthorizer` port allows each one (by default, any topic of the principal's tenant). A topic frame carries its topic and no event id (SSE `data: {"topic", "data"}`), so it never moves the resume point of the user's stream, and it is delivered only from the moment of connecting: the page loads the current state from the API. A malformed list answers 400 `PLATFORM.VALIDATION.INVALID_FORMAT` and a refused topic 403 `PLATFORM.AUTH.FORBIDDEN`.

**Push inside and outside the app**

SSE and Socket.IO deliver while the app or the tab is open: that is in-app push. With the app or the browser closed, the operating system only wakes the app with its native push service. `notifications` picks the channel according to the presence that the gateway records in Valkey:

| User state        | Channel                                    |
| ----------------- | ------------------------------------------ |
| App or tab open   | SSE or Socket.IO                           |
| Web closed        | Web push through FCM with a Service Worker |
| Mobile app closed | APNs (iOS) or FCM (Android)                |

Security alerts go out on every channel at once. Each notification stays in the persistent inbox with a read or unread status, and the per-type and per-channel preferences and quiet hours apply.

## Plans, metering and billing

The `billing` service computes what each tenant must pay and tracks the status of each invoice. Collection is a separate process that connects through a port and moves those statuses.

| Component     | What it does                                                                                                                                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plans         | Versioned catalog with price, billing period, included features (`Feature`) and limits (`Quota`)                                                                                                                                                                                                                              |
| Subscriptions | Tenant, plan, current period and status (`Trialing`, `Active`, `PastDue`, `Suspended`, `Canceled`)                                                                                                                                                                                                                            |
| Metering      | Services publish `BillingEvent.UsageRecorded` with metric, quantity and idempotency key; `billing` aggregates per tenant and period                                                                                                                                                                                           |
| Entitlements  | `@Endpoint({ entitlement: Feature.Webhooks })` and quota checks with a cache in Valkey; when the limit is exceeded it responds `BILLING.QUOTA.EXCEEDED`                                                                                                                                                                       |
| Invoices      | A job closes each period and generates the invoice (`Draft`, `Issued`, `Paid`, `Failed`, `Void`) with its fixed charge and usage lines                                                                                                                                                                                        |
| Collection    | `PaymentProvider` port and the signed routes `POST /v1/billing/payment-notices/paid` and `/failed` (`Access.signed('payment-provider')`, secret `BILLING_PAYMENT_WEBHOOK_SECRET`), so the provider reports results. Until a real provider lands, `staging` and `prod` use the `none` provider, which leaves invoices `Issued` |

- Money as integers of the smallest unit with its currency. A minor unit has the digits `Intl` (CLDR) gives the currency, `Money.fractionDigitsOf`: 2 for USD, 0 for COP and JPY.
- Rates, percentages, exchange rates, unit prices and tax bases are a `Decimal` (`@platform/kernel`): a `bigint` unscaled value and a scale, exact for add, subtract and multiply. `divide`, `round` and `toMoney` take the result scale and a `RoundingMode` (`Down`, `Up`, `Floor`, `Ceiling`, `HalfUp`, `HalfEven`), so no code rounds by accident. It serializes as text, and `PLATFORM.KERNEL.INVALID_DECIMAL` rejects malformed text, a scale above 36 or a division by zero.
- Prices, promotions and taxes of a sale are computed by `@platform/pricing`, with no storage of its own yet: `PriceList` holds the unit prices of a seller in one currency, each with the attributes a line must carry (`{ format: 'imax', day: 'tuesday' }`) and a validity window, and the entry with most conditions wins; a list is tax-included, as consumer prices in Colombia are, or tax-excluded. `Promotion` takes a percent or an amount per unit off the lines that meet its conditions, from a minimum quantity, and with a `code` it is a coupon; each line gets the largest discount, never two. A `Bundle` sells items together at one price (popcorn and a ticket); the calculator applies first the bundle that saves most, as many times as the lines allow, and splits its saving across its lines by their listed amounts, so a ticket and a snack in one combo still carry their own taxes; the units no bundle took get the best promotion. `TaxRuleBook` holds the rules of each tax (named by the application: `vat`, `consumption`, `ica`, a withholding) per item category, nationwide or per jurisdiction, from a listed unit price, versioned by date; for each tax the rule of the jurisdiction of the sale wins over the nationwide one. A tax is `Charged`, added to what the buyer pays, or `Withheld`, kept by the buyer, so the quote has a `total` and a `payable`. `PriceCalculator.quote` rounds half up to the minor unit per line and tax; with a tax-included list it takes the base out of the price and gives any rounding remainder to the largest charged tax, so each line still totals its price. Two prices or two rules that share a date are rejected when the list or book is built.
- Double-entry bookkeeping is `@platform/ledger`: a `Ledger` is the book of the tenant in scope, an append-only journal whose entries have two or more positive lines on open accounts and balance in each currency (`Journal.check`). Each account has one currency and a normal side, its balance is read up to any day from totals per account and day, an entry is undone only by a reversal on the opposite sides (once, and allowed for an entry of a closed period), and `closePeriod` moves the last closed day forward so no entry lands on it. Posting the same entry id again returns it. `TypeOrmLedger` keeps it in the `ledger_*` tables of the service's shards with RLS: day totals grow by an additive upsert, a post holds the book's advisory lock shared and a close holds it exclusive. A service opts in with `LedgerTables` (entities, shard migrations and the tables that move with a tenant). Billing is the first: an issued invoice debits receivables and credits subscription income, a paid one debits collections at the provider and credits receivables, each currency with its own accounts.
- Reconciliation is `@platform/reconciliation`: `Reconciler` matches the service's own movements against an external statement with ordered rules, the strict ones first (one-to-one by the closest amount and then the closest date, or many-to-one grouped by key within a date window, with an amount tolerance and same reference or counterparty when asked), and never pairs two currencies; a match keeps the difference, external minus internal. What no rule matched is kept by `ReconciliationExceptions` in the catalog table `reconciliation_exceptions` as an open exception of the named run, with an owner and a resolution note; recording the same run again closes the exceptions it now matches. A service that reconciles declares `defineReconciliationRpcs` and the runtime answers the list, assign and resolve calls; backoffice-api gathers them at `GET /v1/reconciliation` for the backoffice, and super admins and finance assign and resolve them. Billing reconciles the provider settlement report with `billing.payments.reconcile.v1`: a line pairs with the paid invoice whose number it carries within three days, or by exact amount within a day, and the rest becomes an exception of the run `<tenant>/<run>`. Super admins and finance send that report through backoffice-api, at `POST /v1/reconciliation/billing/payments`, which forwards it to billing and logs the operator.
- Closed months are archived: once the month after has ended too, the daily `billing.archive-invoice-months` job stores the invoices each tenant issued in the month as one JSON document through `files.documents.store.v1` with `RecordClass.AccountingSupport` (ten years under S3 compliance lock), in batches of 100 named `<tenant>/<YYYY-MM>/<first invoice>` so a retry gets the same file, and records the file in `invoices.archived_file_id`. The tenant is the author of the document. A closing company does not wait: `billing.invoices.archive-tenant.v1` archives every invoice of the tenant without an archive, the open months included, up to three months per call, and answers `BILLING.INVOICE.ARCHIVE_PENDING` while some remain, so the `DeleteTenant` saga repeats it before any service erases the tenant.
- Delinquency cycle: `Failed` takes the subscription to `PastDue`; after the grace period, to `Suspended`, which publishes an event and `identity` suspends the tenant.
- Plan changes with proration and an event that updates the entitlements instantly.
- `billing` invoices are internal collection documents. The electronic invoice before the DIAN is issued in the integration with the collection and invoicing provider.

## AWS infrastructure and CI/CD

The infrastructure lives in `backend/infra/terraform` and is organized in reusable modules, stacks with their own state and per-environment values. The details of variables, outputs and commands are in the [Terraform README](../backend/infra/terraform/README.md).

| Stack                            | Resources                                                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `global`                         | One per account, on the state bucket of `bootstrap-account.sh`: GitHub OIDC provider and roles, ECR repositories, the artifacts bucket, the environment hosted zone and the CloudFront certificate                                                            |
| `network`                        | VPC with public, private and data subnets, NAT according to `egress`, VPC endpoints and flow logs                                                                                                                                                             |
| `platform`                       | Alarm topic and budget; ECS cluster; OpenObserve; HTTP API Gateway with its origin authorizer; internal ALB for Fargate APIs and VPC link; real-time ALB with its regional certificate and origin record; VPC Lattice service network (F12); file bucket; SES |
| `data`                           | RDS PostgreSQL with RDS Proxy and replicas, one database per shard and one catalog per service; Valkey; client security group                                                                                                                                 |
| `messaging`                      | Topics, queues and DLQs read from `topology.json`, and the SES events queue                                                                                                                                                                                   |
| `edge`                           | CloudFront with WAF for the Flutter web app, the API and real time, its access logs and the DNS records                                                                                                                                                       |
| `service-base` (one per service) | Roles, log groups, security groups, the service's secrets, its shared environment and its one-off tasks (`migrate` and the `one_off_tasks` of its tfvars), applied before `service` (F12)                                                                     |
| `service` (one per service)      | API (Lambda or Fargate) and its routes, real time, Fargate workers, Lambda consumers, IAM derived from the topology, logs and alarms                                                                                                                          |

**Stacks and environments**

- Each stack has its `config.tf` with an empty S3 backend, its `remote_state.tf` to read the previous ones and a link to the one `stacks/variables_common.tf`. The values live in `environments/<environment>/<stack>/{backend.tfvars,terraform.tfvars}`; a service's, in `environments/<environment>/services/<service>/` for `service` and `environments/<environment>/services/<service>/base/` for `service-base`.
- The deployment order is global, network, platform, data, messaging, edge and then, per service, `service-base`, its one-off tasks and `service`. Deploying a service neither plans nor applies the network, the database or the platform.
- Environments `dev`, `staging` and `prod`. The key of each state is `<region>/<stack>/terraform.tfstate`, `<region>/services/<service>/terraform.tfstate` and `<region>/services/<service>/base/terraform.tfstate` for a service's two stacks, and `global/terraform.tfstate` for the `global` stack of each account: another region is another set of states with the same code.
- `backend/infra/scripts/deploy-aws.sh` runs plan, apply or destroy per stack or per service, with `environments/<env>/common.tfvars` before the stack's own values (F12).
- Terraform `>= 1.11` and AWS provider `>= 6.0, < 7.0`. CI uses the version in `.terraform-version` and tflint the one in `.tflint-version`.

**Runtime per service**

- Each service's API picks `runtime = "lambda"` (HTTP API Gateway) or `"fargate"` (internal ALB behind the VPC link). In both cases it comes in through the same HTTP API, behind CloudFront and its WAF, and an authorizer requires the `X-Origin-Verify` header that only CloudFront knows. Changing runtime means changing that field and the artifact.
- Real time (Socket.IO and SSE) always runs on Fargate behind its ALB, because HTTP API Gateway cuts off at 30 seconds. That ALB sits behind CloudFront: it admits only the CloudFront prefix list and `X-Origin-Verify`.
- Which component runs where (API, worker with relay and jobs, Lambda consumers, migrate task) is the runtime matrix of.
- Messaging permissions come from `producers` and `consumer` in the exported topology: the service's `tfvars` does not repeat topics or queues.

**Network and Internet egress**

The `egress` variable of the `network` stack decides the egress of the private subnets: `none`, `single_nat` (dev) or `per_az_nat` (staging and prod). The data subnets (RDS, RDS Proxy, Valkey) have no route to the Internet and reach AWS only through VPC endpoints. Services go out only over HTTPS; the client security group of the `data` stack opens the exact egress to RDS Proxy, the replicas, Valkey and OpenObserve.

**Data**

- One RDS instance per region with one database per logical shard of each service (`<service>_shard_<n>`) and one catalog per service (`<service>_catalog`), the same as `backend/infra/emulator/postgres/init.sql`. A bootstrap Lambda inside the VPC creates roles, databases with their owner, the grants of the app and reader roles and the `vector` extension; it never deletes.
- Apps never use the master user. Each service has three roles: `<svc>_owner` for migrations, `<svc>_app` for the runtime (no DDL, RLS always applies) and `<svc>_reader` for the replicas, with IAM authentication to RDS Proxy and the replicas. Partition upkeep goes through `SECURITY DEFINER` platform functions that run as the owner.
- Each service receives the `DB_*` variables of `databaseConfigSchema` with `DB_AUTH=iam`: `DB_INSTANCES` has RDS Proxy as the primary and the replicas, read directly (outside Aurora, RDS Proxy only supports the writer instance), and `DB_CATALOG_NAME` its catalog. The pool asks `DatabaseTokenProvider` for a fresh IAM token on each connection.
- The parameter group turns on `rds.logical_replication`, which enables zero-downtime shard moves.
- **Shard instance registration.** Each catalog maps every logical shard to the instance that holds it, in `shard_instances`. The `data` stack `db_services` declares the shards, and `service-base` passes them to the migrate task as `MIGRATE_SHARD_INSTANCES` (shard to instance). After the catalog migration and before the shard migrations, the migrate entry inserts a row for each declared shard. It only inserts: a row that names another instance is kept and logged as a warning, because moving a shard belongs to `migrate move-shard`, and a second run changes no row. The local smoke stacks and the emulator deploy run the same entry, and a script test rejects a write to `shard_instances` in the infrastructure files.
- Valkey authenticates through IAM with one user per service limited to `~<service>:*`; the cache prefixes its keys with the service name. With F4, the ACL adds the shared `auth:*` space: identity writes it and the other services read it.
- **Valkey cluster mode.** The cache is ElastiCache Serverless, which serves the cluster protocol on one endpoint. Keys that one command or script touches share a slot through a hash tag (`{name}` for a Bloom filter, `{usage}` for metering). `service-base` sets `VALKEY_CLUSTER=true`, which opens an `iovalkey` cluster client seeded with the cache endpoint, with TLS and the IAM token on every node connection; `local` and the light emulator profile keep the standalone client. The adapter contracts run against a three-node cluster in `test-int`, and the emulator deploy runs the services on the cluster of the full profile.
- **TLS to the data stores.** RDS Proxy, the replicas and the cache are reached with TLS only: the parameter group sets `rds.force_ssl=1`, RDS Proxy requires TLS, and the serverless cache encrypts every connection. Outside `local` the configuration schemas reject `DB_SSL=false` and `VALKEY_TLS=false` (and a plain `redis://` URL). The image and the Lambda package carry the public RDS CA bundle, and `service-base` points `NODE_EXTRA_CA_CERTS` at it. The emulated primary, replica and Valkey cluster serve TLS with a CA of their own.
- The logs of PostgreSQL and of the administration Lambdas have retention and a CMK.

**Costs and alarms**

The `platform` stack creates the alarm topic (mandatory in staging and prod) and a monthly budget with AWS Budgets (`monthly_budget`) that alerts at 80 % and 100 % actual and at 100 % forecast. `alarm_email` rejects example values in staging and prod.

**Validation in CI**

The `terraform` job in `ci.yml` runs when `backend/infra/**` changes: `terraform fmt -check -recursive`, `backend/infra/scripts/tf-validate.ts` (init without backend, `validate` and `terraform test` with mocked providers in each stack and example), the Python tests of the bootstrap Lambda and of the LocalStack script, `shellcheck` and `tflint` with the AWS ruleset. `security.yml` checks the configuration with Trivy and the Lambda's dependencies with OSV-Scanner (see [Quality and security](#quality-and-security)).

**Deployment pipeline**

`deploy.yml` runs on GitHub Actions with OIDC to AWS, on top of `deploy-environment.sh` and `deploy-aws.sh`: it starts after a green CI on `main`, builds one artifact per commit and promotes it by digest, previews every stack, takes one approval per environment, then plans and applies each stack in order from its own saved plan. Migrations, the signing keys and the seed run as one-off Fargate tasks from `service-base`; a rollback applies the `service` stacks of an earlier commit by digest; `deploy-smoke` runs at the end. `plan-pr.yml` plans pull requests. The runbooks are [first-deploy.md](#first-deploy-of-an-account) and [deploy-and-rollback.md](#deploy-and-rollback). No AWS account is deployed yet: the pipeline is tested by dry runs and by the emulator below, and it stays runnable against a real account.

**Deploy roles**

The `global` stack creates five roles that GitHub assumes through OIDC, each trusted for one GitHub environment and one workflow, all under one permission boundary:

| Role            | Trusted for                                     | May                                                                                   |
| --------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| Deploy          | The `<env>` environment, `deploy.yml` on `main` | Build, promote, plan and apply the stacks, run the one-off tasks, read the test inbox |
| Read-only plan  | `<env>-plan`, `deploy.yml` on `main`            | Read the states and plan the preview                                                  |
| PR plan (`dev`) | Pull requests, `plan-pr.yml`                    | Read and plan, without the states that hold X-Origin-Verify                           |
| `publish`       | Its GitHub environment, `mobile-release.yml`    | Upload the mobile builds to the artifacts bucket                                      |
| `web`           | Its GitHub environment, `publish-web.yml`       | Write the web bucket and invalidate its distribution                                  |

The boundary denies a role changing its own trust or boundary, so those change from an admin session, like the first `global` apply. `global` creates the deploy policy `<name_prefix>-github-deploy` itself (`modules/oidc-github/policies/deploy-stacks.json.tftpl`), limited to the environment `name_prefix` and sized from the AWS actions the `emulator-deploy` CI job records on every run plus the reviewed ones of `backend/infra/emulator/deploy-actions.json`. The deploy role creates a role only with the boundary and passes only roles of the prefix (`iam:PassRole`); `publish` and `web` are pinned to `main` and the `mobile-v*` tags. `deploy_policy_arns` adds a policy only when an account needs more.

**Local development**

There is one local environment, the emulator stack in `backend/infra/emulator`: LocalStack and Moto for the AWS services, PostgreSQL with pgvector (the catalog and two shards of each service, from `postgres/init.sql`), Valkey with its modules (Bloom) and OpenObserve, which receives the OTLP export straight from the services, as in AWS, where there is no Collector. Images are pinned by digest and ports are only published on `127.0.0.1`. The guide is in [Run it locally](#run-it-locally).

Two execution modes exist:

| Mode         | Adapters                                                                                            | What for                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `local`      | In memory, Postgres and Valkey                                                                      | Fast everyday development, without AWS                                           |
| `localstack` | AWS adapters against the emulator stack (LocalStack and Moto)                                       | Testing the AWS integration before deploying                                     |
| emulator     | The released images, deployed to the `nt-emulator` stack by the pipeline itself (`emulator:deploy`) | Every deploy rehearsal, and demos that need replicas, a Valkey cluster or Lambda |

**AWS emulator and the emulator deploy**

The emulator stack in `backend/infra/emulator` is the tool that stands between the mocked Terraform tests and a real account ([how to run it](#the-aws-emulator-and-the-emulator-deploy)). It is one compose project, `nt-emulator`, for Docker or Podman, driven by `pnpm nx run emulator:up|down|status|reset|env`.

| Profile | Runs                                                                                                                                 | For                                                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `light` | The AWS endpoint, LocalStack, Moto, one PostgreSQL, a standalone Valkey and OpenObserve                                              | Development, tests and demos                           |
| `full`  | The light services, a PostgreSQL primary with logical WAL and a streaming replica, a three-node Valkey cluster and Lambda containers | The emulator deploy, replicas, tenant moves and Lambda |

- LocalStack serves what the services call at run time (SQS, SNS, S3, Secrets Manager, KMS, Lambda and more); Moto serves SES and the control plane at API level (EC2, RDS, ECS, ELBv2, ElastiCache, API Gateway v2, VPC Lattice). `endpoints.json` maps each AWS service to its emulator, and the `aws` router sends each request to it.
- The emulator is agnostic of Terraform: the stacks deploy to it unchanged with `deploy-aws.sh`, pointed at it by `AWS_ENDPOINT_URL` alone. Where Moto or LocalStack answers an API differently from AWS, or lacks it, a module of `backend/infra/emulator/moto` or `backend/infra/emulator/localstack` fixes that service inside the emulator, one module per service, installed by its `sitecustomize.py` at startup. Every stack, `global`, `network`, `platform`, `messaging`, `data`, `edge` and a service's `service-base` and `service`, deploys and destroys this way with no override. For `data` the emulator serves the RDS data plane from its PostgreSQL: `moto/rds.py` points every instance, proxy and replica at it, creates the master user there with the privileges of an RDS master and keeps its managed secret in LocalStack; the full profile creates no database itself, the bootstrap does, and marks the extensions trusted, as RDS lets its master create them; the Lambda containers find the emulator CA where they look for the RDS bundle. LocalStack starts a function on the runtime image the engine already holds and pulls only a missing one (`localstack/lambda_runtime_images.py`), so a function is Active in seconds as in AWS instead of downloading its moving public.ecr.aws tag again. Each function container gets the `aws` router as `AWS_ENDPOINT_URL` (`localstack/lambda_aws_endpoint.py`), not LocalStack itself, so a function reaches the services Moto serves as a task container does. SES receives as it does in AWS (`moto/ses_receiving.py`): each message Moto sends goes through the active receipt rule set, and every enabled rule whose recipients cover a recipient publishes the Received notification of SES, with the whole MIME message (text and HTML parts for a simple message), to the SNS topic of each of its SNS actions, as the account of that topic; so `deploy-smoke` reads the test inbox queue of the `platform` stack on the emulator as in AWS. The `serverlessrepo` server serves the Serverless Application Repository from `backend/infra/emulator/serverlessrepo/applications`, with a PostgreSQL single user rotation application that runs on LocalStack, `moto/elasticache.py` serves serverless caches and user groups at the Valkey cluster, `moto/cloudfront.py` the cache, origin request and response headers policies, with the managed ones of AWS, `moto/ecs_services.py` brings each ECS service to its desired count and answers its deployments, as the ECS control plane does, and `moto/ecr.py` puts ECR on the `ecr` registry of the stack, its data plane: the registry address and every repository URI are that registry, and the images of a repository are those it holds. In the full profile `moto/ecs_agent.py` is the ECS data plane: an agent in a thread of Moto, with the socket of the host engine, runs each active service's desired count of containers from its current task definition and replaces them when the service changes, runs each RunTask task once and stops it with the exit code of its container (or `CannotStartContainerError` when its image cannot be pulled), and is the only one that changes the status of a task. Each container is the essential container of its task definition, pulled from the `ecr` registry, with its command, variables and secrets read from the Secrets Manager or Parameter Store of its account, on the `nt-emulator` network with `AWS_ENDPOINT_URL` set to the `aws` router and the credentials of a session of its task role, assumed in the STS of the emulator as ECS assumes it, the emulator CA where `NODE_EXTRA_CA_CERTS` points, the memory of its task definition and the DNS of the emulator; `emulator:down` removes them. The agent registers the address of each service container in the target groups of the load balancers and of the VPC Lattice configurations of its service, as ECS does, and deregisters it when the container goes. VPC Lattice serves each service at its DNS name in the VPC Lattice format (`moto/vpc_lattice.py`) on the port of each listener: where the service or its service network uses `AWS_IAM`, an RPC must carry a SigV4 signature for `vpc-lattice-svcs` that matches the secret of the STS session that signed it (LocalStack answers the session of an access key at `/_emulator/sts/sessions/<id>`, `localstack/sts_sessions.py`), and the auth policy of each must allow `vpc-lattice-svcs:Invoke` on the service path to the role of that session, or the RPC gets 403; the listener rules choose the action by method, path and headers, and a forward reaches an IP target in turn or invokes a Lambda target with the V2 event, with the identity of the caller in `x-amzn-lattice-identity` after any such header of the client is dropped. `moto/data_planes.py` starts the data planes Moto serves in the full profile, from `moto/dataplane`: a DNS server that answers each name a data plane serves with the address of Moto and forwards every other query to the resolver of the network, and a frontend that listens on the ports of the data planes, answers a TLS handshake with a certificate for its server name issued by the emulator CA (whose key the full profile mounts) and hands each request to the data plane of its host. The HTTP APIs serve their endpoints, `<api id>.execute-api.<region>.amazonaws.com`: the route of a request is chosen as API Gateway chooses it (a literal path before a path variable, a greedy one last, a method before ANY, then `$default`), a Lambda REQUEST authorizer runs in LocalStack with the 2.0 payload, once per identity values within its TTL (401 without an identity source, 403 when it denies), and the integration sends the request through its VPC link to the listener of the internal load balancer, with the server name of its TLS configuration as Host, or invokes its Lambda function with the 2.0 payload. The application load balancers serve the DNS names of the load balancers on the ports of their listeners: the rules of the listener are evaluated by priority with the conditions of ELB (host header, path pattern, HTTP header, method, query string, source IP), and the request goes to a registered target in turn with the X-Forwarded headers, keeping WebSocket upgrades open, or gets a redirect or a fixed response. CloudFront serves each enabled distribution at its domain name and its alternate names: the cache behavior of a request is the first ordered one whose path pattern matches, or the default one; a custom origin gets the headers and query string its origin request policy forwards, an S3 origin is read from the S3 of the emulator with the default root object for `/`, an error status gets the page of its custom error response, and every response carries the headers of the response headers policy of its behavior. The DNS of the emulator resolves the names of the hosted zones of Route 53 through their A, AAAA and CNAME records, wildcards and aliases included, so the names of the edge stack reach their distributions as in AWS. A client on the host reaches those names through the HTTP proxy of the full profile, which `emulator:env` sets as `HTTPS_PROXY` with `NODE_USE_ENV_PROXY`; the AWS endpoint and the local ports stay out of it. The overrides and `drift.json` entries that remain are the gaps still to close.
- `pnpm nx run emulator:deploy` deploys the values of one environment (`dev` by default) with the steps of `deploy.yml` and nothing else: the state bucket and the first `global` apply an account bootstrap does, `read-global-outputs.sh`, `publish-service.sh` for every service and the artifact manifest, then `deploy-environment.sh` in preview and deploy mode, which applies every stack, runs the one-off tasks on ECS, waits for the services and their healthy targets and runs `deploy-smoke` against the public API through CloudFront. The scripts reach the emulator through the variables of `emulator:env` and the account of the environment alone; none of them knows the emulator. `--destroy` destroys every stack afterwards.
- The emulator proves the logic and replaces nothing on the real path. It does not exercise identity-based IAM policies, the WAF of CloudFront, or the GitHub approvals; [first-deploy.md](#first-deploy-of-an-account) lists what only a real account can check.

## Operating the platform

How to run, deploy and look after the platform. The environment variables of each service are in the generated [configuration table](runbooks/configuration.md).

### Run it locally

This guide prepares the repository to work from the root with Nx and starts the one local environment, the emulator stack: one AWS endpoint in front of LocalStack and Moto, PostgreSQL, Valkey and OpenObserve.

#### Prerequisites

- Node 24, the version in [`.nvmrc`](../.nvmrc).
- pnpm through Corepack. Enable Corepack once with `corepack enable`; the version comes from the `packageManager` field in [`package.json`](../package.json).
- Flutter, the version in [`front/.flutter-version`](../front/.flutter-version).
- Docker with Compose v2, or Podman with `podman compose`.
- Terraform, the version in [`backend/infra/terraform/.terraform-version`](../backend/infra/terraform/.terraform-version), only for infrastructure changes.

#### Prepare the repository

From the root:

```bash
corepack enable
pnpm install                    # Nx, the backend and the git hooks, in a single node_modules
cd front && flutter pub get     # the front pub workspace
cd ..
```

The front tasks that Nx runs (`analyze`, `format-check` and `test`) use `--no-pub`, so they need the prior `flutter pub get`.

`pnpm install` creates a single `node_modules` at the root (`nodeLinker: hoisted` in `pnpm-workspace.yaml`). If another one shows up inside `backend/`, some dependency ended up with two versions or a library got a `package.json` again; CI fails in that case. To check it:

```bash
find . -path ./node_modules -prune -o -name node_modules -type d -print -prune   # must print nothing
```

The backend libraries are not compiled. Jest, `tsc` and the tools read their TypeScript through the aliases in `backend/tsconfig.base.json`. The tools in `backend/tools` run with `tsx` through their Nx targets, for example `pnpm nx run contracts-export:check`.

#### Everyday commands

All of them run from the root:

| Command                                                                            | What it does                                                           |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `pnpm nx affected -t lint test test-int typecheck build analyze format-check`      | Validates what changed against `main`, the same as CI                  |
| `pnpm nx format:check`                                                             | Checks formatting with Prettier                                        |
| `pnpm nx test platform-persistence`                                                | Runs the unit tests of a backend project                               |
| `INTEGRATION_TESTS=require pnpm nx test-int platform-persistence -c ci --coverage` | Runs its unit and container tests together with the coverage threshold |
| `pnpm nx typecheck platform-persistence`                                           | Checks the types of a project's code and tests                         |
| `pnpm nx build <app>`                                                              | Bundles a backend app into `backend/dist/<app>/`                       |
| `pnpm nx test front-shell_core`                                                    | Tests a front package                                                  |
| `pnpm nx run contracts-export:export`                                              | Exports the contracts in `backend/libs/contracts` to JSON              |
| `pnpm nx run contracts-export:check`                                               | Fails if the exported JSON is out of date                              |
| `pnpm nx show projects`                                                            | Lists the backend and front projects                                   |
| `pnpm nx graph`                                                                    | Opens the project graph                                                |

The `test` target runs the unit tests. Integration tests (`*.int.spec.ts`) run with the `test-int` target against one real PostgreSQL and one Valkey per Jest run, started with Testcontainers, and need Docker running. For example, `pnpm nx test-int platform-persistence` and `pnpm nx test-int platform-adapters-valkey`; `pnpm nx test-int <project> -c ci --coverage` runs both kinds with coverage, as CI does. The guards of the repository run with `node .claude/guards/run-gate.mjs`.

The skills' structure scripts check the files changed against `HEAD` (or the whole tree with `--all`):

```bash
node .claude/skills/backend-structure/scripts/check-structure.mjs
node .claude/skills/front-structure/scripts/check-structure.mjs
```

The contracts' Dart is generated inside `front/`:

```bash
cd front
dart run contracts_gen           # regenerates front/packages/contracts
dart run contracts_gen --check   # fails if the generated Dart is out of date
```

To verify that the microfrontends are still deferred on the web, the same as the CI `web-deferred` job:

```bash
cd front/apps/web
flutter build web --release --source-maps
dart run ../../tools/check_deferred_chunks.dart
```

#### Start the infrastructure

From the root:

1. Start the emulator stack with `pnpm nx run emulator:up`. It returns once every emulator answers.
2. Copy the apps' environment variables with `cp backend/.env.example backend/.env`. The `.env` file is not committed to git.
3. Export the endpoints, the generated database password and the OpenObserve login in the shell: `set -a; eval "$(node backend/infra/rehearsal/emulator-cli.ts env)"; set +a`. A variable of the environment wins over `backend/.env`.
4. Check the status with `pnpm nx run emulator:status`.

Ports are published only on `127.0.0.1`: nothing is exposed to the local network. Images are pinned by tag and digest, and Renovate updates them. The details of the stack are in [The AWS emulator and the emulator deploy](#the-aws-emulator-and-the-emulator-deploy).

#### Services and URLs

| Service     | Port  | Access                                                                                                                                                                                                                                                                                                                                                                |
| ----------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL  | 15432 | Image with pgvector. User `platform`, password from `emulator:env`. Databases: per service, its catalog (`<service>_catalog`) and two shards (`<service>_shard_0`, `<service>_shard_1`) for identity, tasks, notifications, reports and billing                                                                                                                       |
| Valkey      | 16379 | `redis://127.0.0.1:16379`, with the Valkey modules (includes the Bloom `BF.*` commands). It has no web interface                                                                                                                                                                                                                                                      |
| AWS         | 4566  | `http://localhost.localstack.cloud:4566`, the one AWS endpoint, for the services, the AWS CLI and Terraform. Its router sends each call to LocalStack (14566), Moto (5050) or the emulator Serverless Application Repository (15100) by the service that signed it, never to AWS; `backend/infra/emulator/endpoints.json` says which service answers where            |
| ECR         | 15000 | `localhost:15000`, the ECR registry of the emulator: ECR answers its address in `GetAuthorizationToken` and in each repository URI, so images are pushed and pulled there as to ECR. With Podman, `emulator:up` adds `nt-emulator.conf` to `~/.config/containers/registries.conf.d`, which lets it use this registry over plain HTTP, as Docker does for the loopback |
| OpenObserve | 15080 | http://127.0.0.1:15080. The services send OTLP to `/api/default` with the login `emulator:env` prints                                                                                                                                                                                                                                                                 |

Two shards per service are intentional: they test shard routing locally. Each service's migrations add the `saga` schema of the saga log to each of its shard databases. Each service has its own catalog with its shard directory and shard map; no service reads another's. `backend/infra/emulator/postgres/init.sql` creates them, the same layout the `data` stack creates in AWS.

#### Run identity

With the emulator up, its variables exported and `backend/.env` copied from `backend/.env.example` (with your own keys and peppers instead of the `CHANGE_ME_...` values):

```sh
pnpm nx run identity:migrate --args="--target=all"   # its catalog, registers the shards of MIGRATE_SHARD_INSTANCES, then migrates them
pnpm nx run identity:serve     # API at http://localhost:3000
pnpm nx run identity:worker    # outbox relay, consumers and jobs
pnpm nx run identity:seed      # the region's fixed tenants: the platform one and the shared customer one
```

The seed places the fixed tenants in every service through their internal APIs, so it needs the other four services served too, each migrated the same way with its own `SERVICE_NAME`, `DB_CATALOG_NAME`, `VALKEY_KEY_PREFIX` and `MIGRATE_SHARD_INSTANCES`. Its telemetry reaches the OpenObserve of the emulator.

`IDENTITY_MAILER=console` writes emails and SMS with codes and links to the log; with `memory` they stay only in the process, as in the tests. Both need `DEPLOY_ENVIRONMENT=local`: `dev`, `staging` and `prod` accept only the providers of a deployed environment. The identity integration tests start their own PostgreSQL and Valkey with Testcontainers and do not use this infrastructure.

##### Calls between local services

Locally, services call each other with `INTERNAL_API_AUTH=hmac` and the shared `INTERNAL_API_SHARED_SECRET`. The signer sends the format version of the signed text in `x-internal-signature-version`. A service built with another version answers 401 and logs `internal RPC signed with another HMAC format version` with both versions: rebuild and restart every service that calls or is called, so all of them sign the same way. The Lattice identity header (`x-amzn-lattice-identity`) is dropped on the public port; a local service only trusts it on the port of `LATTICE_PORT`, which only AWS sets.

#### Smoke tests of the service images

`pnpm nx run emulator:deploy` deploys `dev` to the full profile of this stack with the steps of `deploy.yml` and ends with the deploy smoke tests of `backend/e2e/deploy-smoke`, which sign up a new account and read its emails from the inbox queue of the emulated SES. The details are in [the AWS emulator and the emulator deploy](#the-aws-emulator-and-the-emulator-deploy).

#### Reset the data

The initialization script only runs when the PostgreSQL volume is empty. `pnpm nx run emulator:reset` removes every volume of the stack and its state folder and starts it again empty; `emulator:down` stops it and keeps the data.

### The AWS emulator and the emulator deploy

The `nt-emulator` stack is the one local environment. It runs one AWS endpoint in front of LocalStack Community and Moto server, PostgreSQL, Valkey, OpenObserve and, in its full profile, a streaming replica, a Valkey cluster and Lambda containers, under one compose project, for development, tests, demos and the emulator deploy. It works the same with Docker and with Podman, and it never calls an AWS account. It proves the deploy logic and replaces nothing on the real path: [first-deploy.md](#first-deploy-of-an-account) lists what only a real account checks, and [deploy-and-rollback.md](#deploy-and-rollback) and [restore-drill.md](#restore-drill) mark each step as rehearsed here or checked only in a real account.

#### Before

- Docker with Compose v2, or Podman with `podman compose` (Podman 5 runs `podman-compose`). `CONTAINER_ENGINE=docker` or `podman` forces one; otherwise Docker is used when its CLI answers.
- Node 24 and `pnpm install` at the root. The full profile needs `openssl` to sign its certificates, and the emulator deploy needs the tools of the pipeline scripts it runs (below). The database bootstrap runs in the `public.ecr.aws/lambda/python:3.13` image of its Lambda runtime, so the host Python does not matter.
- Free ports on `127.0.0.1`: 4566 (the AWS endpoint), 14566 (LocalStack), 5050 (Moto), 15100 (the Serverless Application Repository), 15000 (the ECR registry), 15432 (PostgreSQL), 16379 (Valkey), 15080 (OpenObserve), and for the full profile 15433 (the replica), and 13128 (the HTTP proxy to the data planes). `backend/infra/emulator/emulator.env` changes each of them (`EMULATOR_*_PORT`).
- The state folder is `~/.cache/nt-emulator` (`EMULATOR_STATE_DIR` moves it). Keep it on disk: on a host where `/tmp` is a memory-backed tmpfs, never point it there.
- The full profile mounts the engine socket into LocalStack so it can start Lambda containers: the socket of `DOCKER_HOST` when it is a `unix://` path, else the one Podman reports, else `/var/run/docker.sock`. Use it only on a host where that is acceptable.

The stack touches only its own project: the compose project, network, volumes and containers are named `nt-emulator`, and its commands stop and remove only what it started. Other projects on the host keep running.

#### Profiles

| Profile           | Runs                                                                                                                                                                   | For                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `light` (default) | The AWS endpoint, LocalStack, Moto, one PostgreSQL with the databases of `backend/infra/emulator/postgres/init.sql`, a standalone Valkey and OpenObserve               | Development, tests and demos                                           |
| `full`            | The light services, the primary with logical WAL and the RDS role stand-ins, a streaming replica, a three-node Valkey cluster, Lambda containers started by LocalStack | The emulator deploy, and anything that needs replicas, moves or Lambda |

A command without `--profile` uses the profile last started.

##### TLS in the full profile

The primary, the replica and the Valkey cluster serve TLS only, as RDS Proxy (`rds.force_ssl=1`), the replicas and the serverless cache do. On its first start the full profile creates a CA and one server certificate for `postgres`, `postgres-replica`, `valkey-cluster-1` to `3`, `localhost` and `127.0.0.1` in `~/.cache/nt-emulator/tls`, and mounts them read-only at `/emulator/tls` in those containers. PostgreSQL rejects every TCP connection without TLS in `pg_hba.conf`, the replica clones the primary over TLS and keeps that file, and the cluster nodes listen on their TLS port only, between nodes too. The local socket inside each container stays open to the emulator tooling.

A process reaches them with `DB_SSL=true` and `VALKEY_TLS=true`, and trusts the CA through `NODE_EXTRA_CA_CERTS`, the variable that carries the RDS bundle in AWS: the RDS bundle path in each task container the ECS agent starts and in the Lambda containers LocalStack starts (`LAMBDA_DOCKER_FLAGS`), and the host path that `emulator:env` prints. `psql` from the host uses `sslmode=verify-full sslrootcert=$HOME/.cache/nt-emulator/tls/ca.pem`. Each start creates the material again when the server key is missing, when the CA or the server certificate expires within a week, or when the server certificate does not name exactly these hosts. A volume created before the profile served TLS keeps its old `pg_hba.conf`: run `emulator:reset` once. `emulator:reset` also creates a new CA.

#### Tests and demos

1. Start it: `pnpm nx run emulator:up` (light) or `pnpm nx run emulator:up --profile=full`. It returns once every emulator of the profile answers.
2. Point a process on the host at it: `pnpm nx run emulator:env` prints `AWS_ENDPOINT_URL`, the one AWS endpoint, with test credentials, for the services, the AWS CLI and Terraform alike, `DB_*` for PostgreSQL (with the replica in the full profile), `VALKEY_URL`, the OTLP endpoint and headers of OpenObserve, and in the full profile `DB_SSL=true` and `NODE_EXTRA_CA_CERTS` at the emulator CA. For a shell: `set -a; eval "$(node backend/infra/rehearsal/emulator-cli.ts env)"; set +a`.
3. A container joins the `nt-emulator` network and uses `http://aws:4566`, `postgres:5432`, `postgres-replica:5432`, `valkey:6379`, `valkey-cluster-1:6379` (a cluster client discovers the other nodes) and `http://openobserve:5080`.
4. `pnpm nx run emulator:status` reports each emulator; `emulator:down` stops the stack and keeps its data; `emulator:reset` removes its volumes and state and starts it empty.

Which AWS service answers where is in `backend/infra/emulator/endpoints.json`. The `aws` router of the stack reads the service from the SigV4 credential scope of each request (its `Authorization` header or a presigned query), tells SES from SES v2 and S3 from S3 Control by the path, sends an unsigned request to the emulator of S3 and any service the file does not list to Moto: no request reaches AWS. `localhost.localstack.cloud` and its subdomains resolve to `127.0.0.1` in public DNS, so the account and bucket host prefixes of S3 Control and virtual-hosted S3 reach it too; it rewrites virtual-hosted S3 to path style. `emulator:up` writes its nginx configuration from the file into the state folder. The Testcontainers suites and `pnpm nx run deploy-smoke:local` do not use this stack: they start their own containers.

To exercise sharding on the full profile: the primary has `wal_level=logical`, so a tenant move by logical replication runs as on RDS, and the replica serves the reads of the reader role. The services of the emulator deploy run on the three-node Valkey cluster with `VALKEY_CLUSTER=true`, as they would on the serverless cache; the standalone Valkey serves tests and demos.

#### Emulator deploy

`pnpm nx run emulator:deploy` (`backend/infra/rehearsal/emulator-deploy-cli.ts`) deploys the values of one environment to the full profile with the steps of `deploy.yml`, run as the workflow runs them:

1. starts the full profile and, in the emulated account of the environment (`000000000000` for `dev`, `000000000002` for `staging`, `000000000003` for `prod`, which LocalStack takes from the access key), creates the state bucket and applies `global` once, as the first deploy of an account does;
2. reads the artifacts bucket and the ECR prefix with `read-global-outputs.sh`, builds and publishes every service with `publish-service.sh` (the image to the ECR of the emulator, the Lambda package to the artifacts bucket) and merges the artifact manifest;
3. runs `deploy-environment.sh <environment> preview`, then `deploy`: every stack planned and applied from its own saved plan, the one-off tasks as ECS tasks, the services waited for until ECS reports them stable and their targets healthy, then `deploy-smoke` against `api_base_url` of `edge`, through CloudFront, the HTTP API and VPC Lattice, reading its mail from the test inbox queue.

Run it with `--env=staging` or `--env=prod` to rehearse those values in their own account, and with `--destroy` to destroy every stack of the environment afterwards, services first. Without `--record`, the services deploy at the same time (`PARALLEL_SERVICES=1` of `deploy-environment.sh`), each with its own `TF_DATA_DIR` because the service stacks share their code folder; with `--record`, which reads one Terraform log in order, they deploy one after another.

In CI, the `emulator-deploy` job runs when a deployed input changes: a service, a library, a contract, the infrastructure, the deploy smoke suite or the pipeline. On a pull request it deploys `dev` and runs `deploy-smoke`. On `main` it also destroys every stack, records the AWS calls with `--record` and checks the deploy policy against them. When the job fails it uploads the logs of every container as `emulator-container-logs`. It needs Terraform (the version in `backend/infra/terraform/.terraform-version`), `crane`, the AWS CLI v2, `zip` and `docker` on the PATH; on rootless Podman, `docker` can be a script that runs `podman "$@"`. Its files (plans, previews, the manifest and the artifacts) are under `~/.cache/nt-emulator/deploy/<environment>`.

On the Raspberry Pi, use the Podman socket of the user (`export DOCKER_HOST=unix:///run/user/$(id -u)/podman/podman.sock CONTAINER_ENGINE=podman`). Rootless Podman usually lacks the memory cgroup controller; the CLI then runs the containers without memory limits. Other compose projects keep running; never run `podman system prune` there.

#### When it fails

- A script fails as it would in AWS: read its output. The services and one-off tasks run as `nt-emulator-ecs-*` containers (`podman logs`), the Lambda functions as `nt-emulator-localstack-lambda-*` containers, and Moto logs each data plane request it refuses.
- `<service> has <n> targets that are not healthy`: the health check of the target group still fails on that container after the `target-in-service` waiter gave up; `aws elbv2 describe-target-health` gives the reason, and `podman logs` of the container why it does not answer.
- A service fails with `self-signed certificate in certificate chain`: the emulator CA is not where `NODE_EXTRA_CA_CERTS` points in that container; the ECS agent and LocalStack mount it at the RDS bundle path that `service-base` sets.
- A service answers 500 and the PostgreSQL log says `remaining connection slots are reserved`: every service connects straight to the primary, with no RDS Proxy to pool its connections, so `max_connections` of the primary (and of the replica, which needs as many) must cover the pools of every running service.
- `Error: timeout while waiting for plugin to start`: Terraform could not start a provider plugin in time on a loaded host; run the deploy again.
- A Terraform error names an API that an emulator lacks or answers differently from AWS, or a data plane answers differently from AWS: close the gap in the emulator (`backend/infra/emulator/moto` or `localstack`), never in Terraform or in the pipeline scripts.

### First deploy of an account

Use this once per AWS account (`dev`, `staging`, `prod`), before the pipeline can deploy to it. It creates the Terraform state bucket and applies the account's `global` stack: the GitHub OIDC provider and roles, one ECR repository per service, the artifacts bucket, the environment's hosted zone and the CloudFront certificate. The steps create IAM roles, so a person with the account's admin session runs them.

The template is not deployed to AWS in F12: this runbook is for the optional real deploy of the backlog, and every F12 cycle keeps it current. To rehearse the whole deploy without an account, use `emulator:deploy` of [AWS emulator](#the-aws-emulator-and-the-emulator-deploy). The emulator proves the logic and replaces none of these steps.

Do `dev` first, then `staging` and `prod`. `staging` and `prod` can only promote artifacts from `dev` after their own `global` stack exists and `dev` lists them (step 6).

#### Before you start

- The migrate task of each service registers its shards in `shard_instances` from `MIGRATE_SHARD_INSTANCES`, which `service-base` builds from `db_services` of the `data` stack: no row is written by hand.
- The account exists and you have an IAM Identity Center admin profile for it on this machine (`<env>-admin`). No access key is stored.
- Terraform from `backend/infra/terraform/.terraform-version`, the AWS CLI v2 and Node from `.nvmrc`.
- The apex domain is registered and its public hosted zone exists in the `prod` account.
- In `backend/infra/terraform/environments/<env>/common.tfvars`, which every stack reads, `domain` is the apex domain, not `example.com`. `bootstrap-account.sh` stops while it is a placeholder.
- In `backend/infra/terraform/environments/<env>/global/terraform.tfvars`:
  - `github_repository` is the repository that deploys, `owner/name`.
  - `services` lists the directories under `environments/<env>/services` (a test checks this).
  - No deploy policy is made by hand: `global` creates `<name_prefix>-github-deploy` from the actions the `emulator-deploy` CI job records and the reviewed list of `backend/infra/emulator/deploy-actions.json`, limited to `name_prefix`, and the boundary that every role the deploy creates must carry. `deploy_policy_arns` stays empty unless the account needs an extra policy.
  - If the account already has a GitHub OIDC provider, `oidc_existing_provider_arn` holds its ARN; otherwise the stack creates it.
- The state bucket name in `environments/<env>/global/backend.tfvars` is free in S3. Bucket names are global, so change `name_prefix` in `common.tfvars` and the bucket names of every stack of the environment if it is taken.

#### Steps

1. Open the admin session and check the account:

   ```bash
   aws sso login --profile <env>-admin
   export AWS_PROFILE=<env>-admin
   aws sts get-caller-identity
   ```

2. Preview the bootstrap, then run it. It creates the state bucket of `environments/<env>/global/backend.tfvars`, versioned, encrypted with KMS, private and TLS-only; Terraform locks the state with S3 native locking. Running it again changes nothing:

   ```bash
   DRY_RUN=1 backend/infra/scripts/bootstrap-account.sh <env>
   backend/infra/scripts/bootstrap-account.sh <env>
   ```

3. Plan the `global` stack, read the plan and apply exactly that plan:

   ```bash
   ENV=<env> backend/infra/scripts/deploy-aws.sh plan global
   ENV=<env> backend/infra/scripts/deploy-aws.sh apply global
   ```

   In `dev` and `staging`, the apply creates the zone early and then waits, up to 75 minutes, for the certificate validation, which needs step 4. Do step 4 from another terminal while it waits. If it times out, finish step 4 and run plan and apply again.

4. Delegate the zone (`dev` and `staging` only). Read the name servers of `<env>.<domain>` and add an `NS` record for that name, with those four name servers, to the apex zone in the `prod` account:

   ```bash
   zone_id="$(aws route53 list-hosted-zones-by-name --dns-name <env>.<domain> \
     --query 'HostedZones[0].Id' --output text)"
   aws route53 get-hosted-zone --id "$zone_id" --query 'DelegationSet.NameServers'
   ```

   After the apply, `terraform -chdir=backend/infra/terraform/stacks/global output -json hosted_zone` prints the same name servers. `prod` uses the apex zone itself and has nothing to delegate.

5. Set the GitHub variables of the environment named like the account (`dev`, `staging` or `prod`) and of its plan environment (`<env>-plan`) from the stack outputs, as [deploy-and-rollback.md](#deploy-and-rollback) lists them:

   ```bash
   terraform -chdir=backend/infra/terraform/stacks/global output -json github_oidc
   terraform -chdir=backend/infra/terraform/stacks/global output -raw artifacts_bucket
   ```

   | Variable               | Environment           | Value                            |
   | ---------------------- | --------------------- | -------------------------------- |
   | `AWS_DEPLOY_ROLE_ARN`  | `<env>`               | `github_oidc.deploy_role_arn`    |
   | `AWS_PLAN_ROLE_ARN`    | `<env>-plan`          | `github_oidc.plan_role_arn`      |
   | `AWS_PUBLISH_ROLE_ARN` | `<env>`               | `github_oidc.publish_role_arn`   |
   | `AWS_WEB_ROLE_ARN`     | `<env>`               | `github_oidc.web_role_arn`       |
   | `AWS_REGION`           | `<env>`, `<env>-plan` | `region` of the global tfvars    |
   | `NAME_PREFIX`          | `<env>`               | `name_prefix` of `common.tfvars` |
   | `ARTIFACTS_BUCKET`     | `<env>`               | `artifacts_bucket`               |
   | `ALARM_EMAIL`          | `<env>`, `<env>-plan` | The mailbox of the alarm topic   |

   In `dev`, also set `AWS_PR_PLAN_ROLE_ARN` (`github_oidc.pr_plan_role_arn`) and `AWS_REGION` as repository variables, because pull request plans run outside any GitHub environment. The roles trust the subject claim that the repository's OIDC customization builds from `repo`, `context` and `job_workflow_ref` ([deploy-and-rollback.md](#deploy-and-rollback), "Before the first deploy"). Give `staging` and `prod` required reviewers, and none to the `-plan` environments. Until `AWS_DEPLOY_ROLE_ARN` is set, `deploy.yml` skips every job; until `AWS_PR_PLAN_ROLE_ARN` is set, `plan-pr.yml` skips its plan.

6. After the `global` stack of `staging` or `prod` exists, let it promote from `dev`: add its account id to `promotion_account_ids` in `environments/dev/global/terraform.tfvars`, then plan and apply `dev`'s `global` stack from a `dev` admin session as in step 3. The `dev` repositories and the artifacts bucket then let that environment's deploy role pull images and read the Lambda packages under `lambda/`. An entry added before its role exists makes the apply fail, because AWS rejects a policy whose principal does not exist.

#### Done when

- `aws s3api get-bucket-versioning --bucket <state bucket>` answers `Enabled`, and `deploy-aws.sh plan global` shows no changes.
- In `dev` and `staging`, `dig NS <env>.<domain>` returns the zone's name servers.
- `aws acm describe-certificate --region us-east-1 --certificate-arn "$(terraform -chdir=backend/infra/terraform/stacks/global output -raw cloudfront_certificate_arn)"` shows `ISSUED`. The `edge` stack reads this certificate and the hosted zone from the `global` state; no value is copied by hand.
- The GitHub environment has the variables of step 5.

#### What only a real account checks

The emulator deploy runs this order on the emulator with the same scripts. It cannot check the items below. Check each on the first `dev` deploy, and record a failure as an issue before promoting to `staging`.

| Check                                                                   | How                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The deploy policy and its boundary allow every action of every stack    | The first `global` apply and the first `dev` deploy end without `AccessDenied`. Add a denied action to `reviewed` in `deploy-actions.json` and to the deploy policy; `deploy-policy.spec.ts` fails until both have it |
| The OIDC trusts                                                         | `deploy.yml` assumes the deploy role only from `main` in the `<env>` environment; a run from another branch is refused                                                                                                |
| Approvals                                                               | A `staging` deploy waits for its reviewer after the preview                                                                                                                                                           |
| VPC Lattice with SigV4                                                  | `deploy-smoke` passes, so identity reached notifications through Lattice; an RPC from a role outside the auth policy gets 403                                                                                         |
| The Lattice identity header on the public path                          | A public request to `/internal/calls/<id>` with `x-amzn-lattice-identity` gets 404 or 401, and the Fargate APIs are healthy in their Lattice target group on `LATTICE_PORT`                                           |
| IAM authentication and the ACL of the serverless cache, in cluster mode | No service reports Valkey as `degraded` on `HealthRoute.Ready`; a key outside its prefix fails with `NOPERM`; a revocation and a directory change reach every process over pub/sub                                    |
| The RDS CA chain                                                        | A service connects to RDS Proxy and to a replica with `DB_SSL=true` and the bundle `NODE_EXTRA_CA_CERTS` names; `psql "sslmode=disable"` is refused by both. The emulator proves the same with its own CA only        |
| `CloudFront-Viewer-Address`                                             | A request that sends its own value sees it overwritten in the access log                                                                                                                                              |
| WAF and X-Origin-Verify                                                 | A request straight to the HTTP API or to the real-time ALB, without the header, is refused                                                                                                                            |
| Alarms and telemetry                                                    | Each alarm of the catalog has data, the Valkey memory alarm has its `clusterId` dimension, and a span reaches OpenObserve                                                                                             |
| Point-in-time restore                                                   | The restore drill of [restore-drill.md](#restore-drill) in `staging`                                                                                                                                                  |
| Cross-account promotion                                                 | The first `staging` deploy copies the images and packages of `dev` with the grants of `promotion_account_ids` and `crane` against ECR                                                                                 |
| ECS tasks, services and their stability                                 | The one-off tasks end with exit code 0 on Fargate, and `aws ecs wait services-stable` and the target health pass                                                                                                      |
| SES                                                                     | The test inbox of `dev` and `staging` receives the mail of the account `deploy-smoke` signs up, through its MX record and active receipt rule set; production access is granted in `staging`                          |
| The boundary on the roles the stacks create                             | The `bootstrap` and `proxy` roles of `rds-postgres` and the `authorizer` role of `http-api` are created; `aws iam get-role` shows `PermissionsBoundary` on each                                                       |
| A cluster subscriber across the IAM disconnect                          | After the 12-hour disconnect of the serverless cache, a revocation and a directory change still reach every process over pub/sub                                                                                      |
| State encryption                                                        | `aws s3api head-object` on a state object shows `aws:kms` and the key of the state bucket                                                                                                                             |
| The internal certificates                                               | In `staging`, API Gateway reaches the internal API ALB and the services reach OpenObserve over HTTPS, and a plain HTTP request to either listener is refused                                                          |
| The first `edge` apply                                                  | After the NS delegation of P3, `edge` reads the certificate and the zone from `global`, and `app.<env>.<domain>` answers through CloudFront                                                                           |

### Deploy and rollback

Use this to deploy `dev`, promote a commit to `staging` or `prod`, roll an environment back, or read why a deploy stopped. `deploy.yml` runs the steps of; `backend/infra/scripts/deploy-environment.sh` is the one place that orders them. Without an AWS account, `emulator:deploy` of [AWS emulator](#the-aws-emulator-and-the-emulator-deploy) runs this script itself on the emulator, for `dev`, `staging` or `prod`. "Where each step is proven" below says which steps it rehearses and which only a real account checks.

#### Before the first deploy

- The account has its state bucket and `global` stack ([first-deploy.md](#first-deploy-of-an-account)).
- The repository's OIDC subject claim includes the workflow, because every pipeline role trusts `repo`, `context` and `job_workflow_ref`. Set it once, as a repository admin:

  ```bash
  gh api -X PUT repos/<owner>/<repo>/actions/oidc/customization/sub \
    -F use_default=false -f 'include_claim_keys[]=repo' -f 'include_claim_keys[]=context' \
    -f 'include_claim_keys[]=job_workflow_ref'
  ```

- The trusts: the deploy and plan roles accept `deploy.yml` on `main`, the PR plan role `plan-pr.yml` on any pull request ref, the publish role `mobile-release.yml` on `main` or a `mobile-v*` tag, and the web role `publish-web.yml` on `main`.
- The boundary keeps the deploy role from changing the pipeline roles, the deploy policy and the boundary. A `global` plan that changes them fails in the deploy job with `AccessDenied`: apply that `global` plan from an admin session, as in [first-deploy.md](#first-deploy-of-an-account), step 3, and run the deploy again.
- GitHub environments: `dev`, `staging` and `prod`, with required reviewers on `staging` and `prod`; and `dev-plan`, `staging-plan` and `prod-plan`, without reviewers. The variables of each are in [first-deploy.md](#first-deploy-of-an-account), step 5.
- Repository variables: `AWS_PR_PLAN_ROLE_ARN` and `AWS_REGION` for `plan-pr.yml`; `PROMOTION_SOURCE_REGISTRY` (`<dev account>.dkr.ecr.<region>.amazonaws.com`), `PROMOTION_SOURCE_ECR_PREFIX` (the `dev` `name_prefix`) and `PROMOTION_SOURCE_ARTIFACTS_BUCKET` (the `dev` artifacts bucket) for promotions; `PROD_APPLY=true` only once applying `prod` is decided. Until then a `prod` run produces the preview and stops.
- `main` requires `ci-ok` and the `Security` workflow jobs `gitleaks`, `dependency-review`, `osv-scanner`, `iac-scan` and `codeql` (prerequisite P5 of the F12 plan); `ci-workflow.spec.mjs` fails when a job of `security.yml` is missing from this list.

#### What a run does

1. **Context.** A successful `CI` run of a push to `main` deploys that commit to `dev` and builds it. A manual run takes `environment` and either `commit`, which must carry a successful `deploy/<previous environment>` commit status (`dev` before `staging`, `staging` before `prod`), or `rollback_to`, which must carry `deploy/<environment>`.
2. **Build** (`dev` only). With the `dev` deploy role, every folder under `environments/dev/services` is built once on the ARM64 runner: the image is pushed as `sha-<commit>` and the Lambda package goes to `lambda/<service>/<commit>.zip` with its SHA-256. The digests and hashes form the artifact manifest, kept 90 days as `artifact-manifest-<commit>`.
3. **Preview**, in `<env>-plan` with the read-only plan role. Every stack is planned against the current state without the lock; the job summary lists each changed address, and the `preview-<env>-<commit>` artifact keeps them with the manifest. A rollback previews only the `service` stacks of the rollback commit, with the manifest read from that environment's registry and bucket. On a first deploy, a stack that reads a stack without state yet cannot be planned: it is listed under **Not planned** at the top of the summary, and the deploy creates it without a reviewed plan, stopping on any destroy and before the stack if it has a state by then. A plan can also fail because it reads a change this deploy applies first, such as a service the generator just added to `db_services` and `valkey_services` of `data`, a queue added to `messaging` with its consumer, or a new Lattice callee. When an earlier shared stack, or the service's own `service-base`, has changes in the same preview, the failing stack is listed under **Not planned** as `<stack>: waits for <stack>`. Review the change of the stack it waits for: the deploy plans the waiting stack right after that apply and applies it only if its plan destroys or replaces nothing. If it would, the run stops with `The plan destroys or replaces addresses its preview did not list`; run the workflow again, so the new preview plans that stack against the applied state and shows the destroy. Any other failed plan fails the preview: fix it and run the deploy again.
4. **Deploy**, in `<env>`. Reviewers of `staging` and `prod` approve here, after reading the preview. A promotion first copies each image by digest with `crane copy` and each package after checking its SHA-256. Then `deploy-environment.sh`:
   - checks that the account holds exactly the manifest's digests and hashes, and stops before any plan otherwise;
   - plans and applies `global` (only when its plan changes something), `network`, `platform`, `data`, `messaging` and `edge`, each from its own saved plan, right after the stack before it;
   - for each service, in folder order: applies `service-base`; runs each `before_migrate` task of its `one_off_tasks` while a secret the task fills is empty (identity's `signing-keys`); runs `migrate` as a one-off ECS task with the migrate task role, which alone connects as `<service>_owner`: it migrates the catalog, inserts the shards of `MIGRATE_SHARD_INSTANCES` (from `db_services` of `data`) into `shard_instances` and migrates every shard; applies `service` (the apply waits for the ECS services to be stable); then waits for `services-stable` and for every target of its target groups to pass its health check (`aws elbv2 wait target-in-service`), because ECS can report a service stable before the load balancer has checked its new task;
   - runs identity's `seed` task and, outside `prod`, runs `deploy-smoke` against `api_base_url` of `edge`: it signs up a new account through the public API and reads its emails from the SES test inbox of the `platform` stack (`smoke_inbox_queue_url`, `smoke_email_domain`). `prod` has no test inbox and runs no suite.
5. The job records `deploy/<env>` as a successful status on the commit. Plan files live in the runner's temporary folder and an `always()` step deletes them.

An apply stops when its plan destroys or replaces an address that the preview of the same stack did not list. Downstream plans may still differ from their preview in updates, because the preview read the outputs before the deploy.

#### Steps

- **Deploy `dev`**: merge to `main`. Nothing else.
- **Promote**: run `Deploy` with `environment=staging` (or `prod`) and `commit=<full SHA>`. Read the preview in the run summary, then approve the `staging` (or `prod`) deployment.
- **Roll back**: run `Deploy` with the environment and `rollback_to=<full SHA>` of a commit deployed there before. Only the `service` stacks are planned and applied, with that commit's code, values and digests; `global` to `edge`, `service-base`, `migrate` and `seed` are skipped, and the suite signs up a new account as on a deploy. Migrations are never rolled back: every release only expands the schema.
- **Pull requests**: `plan-pr.yml` plans against `dev` the shared stacks and `service-base` stacks a pull request changes, with the read-only PR plan role, and posts them as a comment. It never plans `edge`, and a stack whose state that role may not read is listed as not planned. Pull requests from forks are skipped.

#### When a run stops

| Message                                                                          | What it means and what to do                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `has no successful deploy/<env> status`                                          | The commit was not deployed to the previous environment (or, for a rollback, to this one). Promote it in order.                                                                                                                                                                                                                                                                                                                                                         |
| `The artifact manifest of <commit> is no longer kept`                            | The manifest artifact expired. Push the commit again through `main`, or roll forward with a newer commit.                                                                                                                                                                                                                                                                                                                                                               |
| `Digest mismatch` or `Package mismatch`                                          | The account holds other bytes under that tag or key than the manifest. Nothing was planned. Find who pushed them; tags are immutable, so this means a copy from another commit or a manual upload.                                                                                                                                                                                                                                                                      |
| `The plan destroys or replaces addresses its preview did not list`               | The state changed between the preview and the deploy, or a stack that waited for another one would destroy or replace something once that one is applied. Nothing of that stack was applied. Run the workflow again, so the preview shows the destroy, and approve it knowingly.                                                                                                                                                                                        |
| `failed although every stack it reads has a state and no change in this preview` | A plan fails on its own, not because of a stack the deploy applies first. Nothing was deployed. Read the plan error in the preview log, fix it and run the deploy again.                                                                                                                                                                                                                                                                                                |
| `The task ended with exit code <n>`                                              | A one-off task failed. Its log group is in the `migrate_task` or `one_off_task` output of `service-base`. A failed migration leaves the shards it finished migrated; fix forward and run again. The task log also carries `shard already registered on another instance; kept` when `shard_instances` names another instance for a declared shard: the task keeps that row, so check whether a shard move placed it there or the declaration in `db_services` is wrong. |
| `targets that are not healthy`                                                   | The new tasks do not pass `HealthRoute.Ready`. The ECS circuit breaker rolls the service back; see [Run the services](#run-the-services).                                                                                                                                                                                                                                                                                                                               |

#### Done when

- The run's last step recorded `deploy/<env>` on the commit and `deploy-smoke` passed (outside `prod`).
- `aws ecs describe-services` shows each service with one deployment, at the new task definition.

### Run the services

The seven services in the template (identity, tasks, notifications, reports, billing, sagas and backoffice-api) share the `@platform/service` runtime, so they are operated the same way. This runbook says what to check and what to do in each case.

#### Processes

Each service has three entry points, built in `backend/dist/<service>`:

| Entry point   | What it runs                                                                  | Local command                   |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------- |
| `http.mjs`    | The public and internal APIs                                                  | `pnpm nx run <service>:serve`   |
| `worker.mjs`  | The SQS consumers, the outbox relay, saga recovery and the jobs               | `pnpm nx run <service>:worker`  |
| `migrate.mjs` | The service's catalog and per-shard migrations (`catalog`, `shards` or `all`) | `pnpm nx run <service>:migrate` |

Each service has its own catalog database, `<service>_catalog`, with its shard directory, shard map and catalog tables; identity's also holds the global indexes. A service never reads another service's catalog: to know where a tenant lives it reads its own directory, which identity fills with `<service>.tenant-directory.place.v1`.

In AWS, migrations run as a task before deploying the new version; a failing migration stops the deployment. Between the catalog and the shards, the task registers each shard of `MIGRATE_SHARD_INSTANCES` in the catalog directory (`shard_instances`); it only inserts, so a shard that names another instance keeps it and the task logs a warning. Without the variable, as in `backend/.env`, it registers nothing and migrates the shards the directory already lists.

The identity seed (`pnpm nx run identity:seed`) creates the region's fixed tenants and registers them in the directory of tasks, notifications, reports and billing, so it runs after those are deployed. It is idempotent: if it fails because a service does not respond, run it again once it responds. A tenant that existed before the services placed tenants is registered by calling `<service>.tenant-directory.place.v1` with its region and its shard groups.

#### Health

- `GET /health/live`: the process responds. If it fails, the orchestrator restarts the task.
- `GET /health/ready`: the service's catalog and every shard respond. A task that is not ready leaves the load balancer without being restarted.

If `ready` fails on every task, check RDS Proxy and IAM database authentication: the component role needs `rds-db:connect` for its `DB_USER`, and the proxy needs the role's secret. Valkey is not part of readiness: while it is down, `ready` stays up and reports `valkey: degraded`, and authenticated requests answer 503 with `PLATFORM.DEPENDENCY.UNAVAILABLE` until it is back.

#### Telemetry

In AWS each process exports logs, metrics and traces over OTLP/HTTP straight to OpenObserve, from Fargate and from Lambda; there is no Collector, sidecar or layer. `service-base` sets `OTEL_EXPORTER_OTLP_ENDPOINT` and the sampler, and delivers `OTEL_EXPORTER_OTLP_HEADERS` from the OpenObserve secret, through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda. A Lambda function flushes its telemetry before each invocation returns, and gives up on the flush after 2 seconds.

- Traces use head sampling: `OTEL_TRACES_SAMPLER_ARG` keeps every new trace in `dev`, 0.2 in `staging` and 0.05 in `prod`, and a trace with a sampled parent follows its parent. Logs and metrics are not sampled, so look a request up by its log first; its trace may be missing in `staging` and `prod`.
- HTTP and `fetch` spans carry the path but no query string, so a token in a query never reaches OpenObserve.
- No telemetry from a service: check that the platform stack has OpenObserve (`observability` output) and that the task has `OTEL_EXPORTER_OTLP_ENDPOINT`. Without OpenObserve, `service-base` starts the services with `OTEL_SDK_DISABLED=true` and the logs go to stdout and CloudWatch Logs. A 401 from OpenObserve in the task logs means the headers do not match the root password: see [rotating service secrets](#rotate-service-secrets).

OpenObserve has no public entry: its internal ALB admits only the VPC CIDR. To open the console, forward a local port to the OpenObserve task with ECS Exec and SSM:

```bash
TASK=$(aws ecs list-tasks --cluster <name_prefix> --service-name openobserve --query 'taskArns[0]' --output text)
RUNTIME=$(aws ecs describe-tasks --cluster <name_prefix> --tasks "$TASK" \
  --query 'tasks[0].containers[?name==`openobserve`].runtimeId | [0]' --output text)
aws ssm start-session --target "ecs:<name_prefix>_${TASK##*/}_${RUNTIME}" \
  --document-name AWS-StartPortForwardingSession --parameters '{"portNumber":["5080"],"localPortNumber":["5080"]}'
```

Then open `http://localhost:5080` and sign in with `ZO_ROOT_USER_EMAIL` and `ZO_ROOT_USER_PASSWORD` from the OpenObserve secret (`<name_prefix>-openobserve-root`).

#### Alarms

Every alarm notifies the alarm topic of the `platform` stack, which emails the address of `ALARM_EMAIL`.

| Alarm                                                                                    | Stack       | What to do                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<name_prefix>-<service>-api-5xx-rate`                                                   | `service`   | Look up the 5xx answers of the service in OpenObserve by `status`; check its dependencies with `GET /health/ready`                                                                                                |
| `<name_prefix>-<service>-api-p99-latency`                                                | `service`   | Find the slow spans of the service; check RDS CPU, pinned proxy connections and Valkey                                                                                                                            |
| `<name_prefix>-<service>-api-no-healthy-targets`                                         | `service`   | The Fargate API has no healthy task: read the stopped tasks of its ECS service and their logs, then `GET /health/ready`                                                                                           |
| `<name_prefix>-<service>-sagas-awaiting-intervention`                                    | `service`   | A saga stopped in `RequiresIntervention` or `CompensationFailed`: see [Sagas](#sagas)                                                                                                                             |
| `<name_prefix>-<service>-scheduled-job-failures`                                         | `service`   | A scheduled job threw, or left items it could not handle; the `Job` dimension of `ScheduledJobFailures` and the job log name it                                                                                   |
| `<name_prefix>-billing-unexpected-payments`                                              | `service`   | An approved charge arrived for an invoice that was already paid: find `approved charge recorded on a paid invoice` in the billing log, check the attempts of that invoice and refund the charge with the provider |
| `<name_prefix>-<function>-errors`, `-async-dlq-not-empty`                                | `service`   | Errors of a Lambda function, or failed asynchronous invocations waiting in its DLQ                                                                                                                                |
| `<queue>-dlq-not-empty`, `<queue>-dlq-oldest-message-age`                                | `messaging` | Messages in a DLQ: see [Queues and DLQs](#queues-and-dlqs)                                                                                                                                                        |
| `<queue>-oldest-message-age`                                                             | `messaging` | A consumer stopped or falls behind: check the worker or consumer of that queue                                                                                                                                    |
| `<name_prefix>-rds-*` (CPU, free storage, memory, pinned proxy connections, replica lag) | `data`      | Scale the instance or its storage, or find the queries that pin proxy connections                                                                                                                                 |
| `<name_prefix>-valkey-memory`                                                            | `data`      | The cache is near its storage limit and stops accepting writes when it reaches it: raise `valkey_cache_usage_limits`                                                                                              |

The 5xx rate of a Fargate API comes from its target group on the internal ALB. A Lambda API and the sagas count through CloudWatch embedded metric lines on stdout (`ALARM_METRICS_ENABLED`, namespace `Platform`, dimension `Service`): `HttpServerErrors` for each 5xx answer, over the invocations of the function, `SagasAwaitingIntervention` for each saga that stops for a person, and `UnexpectedPayments` for each approved charge billing records on an invoice that was already paid. The counters come from the process that made the transition, so one that dies right after it does not count it; the saga still waits in its shard.

#### Jobs

Jobs are `ScheduledJob` instances run by `@platform/scheduling` with a lock in Valkey, so each one runs on a single task at a time. While Valkey is down every run is skipped and the next occurrence tries again.

| Service       | Job                                                                                                                                    | What it does                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| identity      | `identity.clean-up-tenant-moves`                                                                                                       | Deletes the source of moves once the grace period has passed                                  |
| identity      | `identity.rotate-login-attempt-partitions`                                                                                             | Creates and drops login attempt partitions                                                    |
| identity      | `identity.purge-password-resets`, `identity.sweep-reserved-lookups`, `identity.flush-api-key-usage`, `identity.erase-unclaimed-guests` | Identity maintenance                                                                          |
| files         | `files.expire-abandoned-uploads`, `files.purge-erased-uploaders`, `files.report-storage-usage`, `files.delete-retained-files`          | Expires abandoned intents, anonymizes erased uploaders, reports storage and applies retention |
| tasks         | `tasks.purge-deleted`                                                                                                                  | Deletes removed tasks once their retention has passed                                         |
| notifications | `notifications.retry-deliveries`                                                                                                       | Retries failed email and push deliveries                                                      |
| notifications | `notifications.purge-read`                                                                                                             | Deletes old read notifications                                                                |
| reports       | `reports.expire-runs`                                                                                                                  | Expires run results                                                                           |
| reports       | `reports.backfill-projections`                                                                                                         | Backfills projections from tasks and billing changes                                          |
| billing       | `billing.close-invoice-periods`                                                                                                        | Closes periods and issues invoices                                                            |
| billing       | `billing.advance-dunning`                                                                                                              | Advances dunning for failed invoices                                                          |
| billing       | `billing.archive-invoice-months`                                                                                                       | Archives the invoices of closed months under a compliance lock                                |
| agreements    | `agreements.purge-expired-codes`                                                                                                       | Deletes acceptance codes a day after they expire                                              |
| webhooks      | `webhooks.send-deliveries`                                                                                                             | Sends the due webhook deliveries of every shard, every 5 seconds                              |

Every service also runs the outbox relay, the retention of the outbox and of `processed_messages`, `scheduling.dispatch-one-off-jobs`, `scheduling.run-long-jobs` (in every process at once, without the lock: each claims its own long jobs), and `SagaRecoveryJob` if it orchestrates sagas. A job that does not run is usually a lock held in Valkey by a dead task: the lock expires on its own with its lease; do not delete it by hand unless the owning task no longer exists.

#### Queues and DLQs

Every queue in `topology.json` has its DLQ. A message reaches the DLQ when its handler failed with a non-retryable error or ran out of attempts.

1. Read the message from the DLQ (the backoffice `/backoffice/dlq` page shows the first ones with their error) and look up its `traceid` in the logs in OpenObserve: the consumer log gives the error code. Its trace may be missing outside `dev`, where traces are sampled.
2. If the error was transient (a dependency was down), redrive the DLQ to its queue from the backoffice page, which asks for a reason, or with the SQS console or `aws sqs start-message-move-task`. The consumer processes it only once: `processed_messages` recognizes an already completed message.
3. If the error was in the content (`PLATFORM.MESSAGING.INVALID_ENVELOPE`, `IDEMPOTENCY_CONFLICT`), do not redrive it: fix the producer and discard the message.

#### Sagas

A saga in `Suspended` resumes on its own. One in `RequiresIntervention` or `CompensationFailed` needs a person, and raises the `sagas-awaiting-intervention` alarm of its service: check the log (`saga.instances` and `saga.step_log` on the tenant's shard) for the failed step and its code, fix the cause, and retry, compensate or resolve it from the company console (`POST /v1/companies/{tenantId}/sagas/{sagaId}/intervene`).

#### Common errors

| Code                                 | What it means                                                  | What to do                                                                                 |
| ------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `PLATFORM.SHARDING.TENANT_MIGRATING` | The tenant is being moved; the write waited and did not get in | Nothing: the client retries with `Retry-After`. If it lasts, check the move                |
| `PLATFORM.SHARDING.WRONG_REGION`     | The tenant lives in another region                             | The front retries on its own against `details.apiBaseUrl`; check `REGIONS` if no URL comes |
| `PLATFORM.SHARDING.UNKNOWN_TENANT`   | The service directory does not have the tenant                 | Check that the identity seed ran and that the tenant signup finished                       |
| `PLATFORM.SHARDING.KEY_MISSING`      | A query ran without a tenant or a shard key                    | It is a programming error: fix the use case                                                |
| `BILLING.QUOTA.EXCEEDED`             | The tenant reached its plan's limit                            | The tenant changes plan; support can check usage in billing                                |

#### Configuration

Each service validates its configuration at startup and does not start with an invalid value; the log names the variable. The common variables are in `backend/.env.example`. The tenant move variables (`TENANT_MOVE_*`, `TENANT_WRITE_GATE`) and the region variables (`REGIONS`, `SERVICE_REGION`) are described in [moving a tenant](#move-a-tenant).

### Rotate service secrets

Each secret has one owner stack, listed in. A service's own secrets live in its `service-base` stack: each variable of `generated_secrets` is a Secrets Manager secret that Terraform fills once with an ephemeral random value through a write-only attribute, so no value reaches a plan, a state, the tfvars or the repository. There is no `secrets` block to fill by hand: `secrets` in the tfvars is only for a secret created outside the stack. The identity signing keys have their own runbook: [rotating the identity keys](#rotate-the-identity-signing-keys).

#### How a new value reaches the services

- Fargate injects each secret at task start (`valueFrom`), so a new value needs a forced new deployment of every ECS service of the service (`aws ecs update-service --force-new-deployment`, or a deploy).
- Lambda reads `SECRETS_MAP` once per execution environment, before validating the configuration. A deploy starts new execution environments; without one, a warm environment keeps the old value until Lambda recycles it.

#### Internal API secret

`INTERNAL_API_SHARED_SECRET` signs and verifies internal RPCs with HMAC when `INTERNAL_API_SIGNER=hmac` or `INTERNAL_API_AUTH=hmac` (local and tests). It is never created in AWS: there `service-base` sets `INTERNAL_API_SIGNER=sigv4` and `INTERNAL_API_AUTH=iam`, each service signs with its own role and VPC Lattice verifies the caller, so there is no secret to rotate.

With HMAC there is one secret for all services. `INTERNAL_API_SHARED_SECRET_PREVIOUS` holds a second value that incoming calls may still be signed with; nothing is signed with it. A rotation overlaps both values, so the services can be deployed one at a time with no failed call:

1. Generate the new value (`openssl rand -base64 32`). Set it as `INTERNAL_API_SHARED_SECRET_PREVIOUS` on every service, keep `INTERNAL_API_SHARED_SECRET` as it is, and deploy them in any order. Each one now accepts both values and still signs with the old one.
2. Swap them: the new value becomes `INTERNAL_API_SHARED_SECRET` and the old one `INTERNAL_API_SHARED_SECRET_PREVIOUS`. Deploy the services in any order. A service already deployed signs with the new value, and every service accepts both.
3. Once every service runs step 2, remove `INTERNAL_API_SHARED_SECRET_PREVIOUS` and deploy again. Only the new value is accepted.

Check after each step that no saga ended up in `RequiresIntervention` because of rejected calls (`PLATFORM.INTERNAL_API.UNAUTHENTICATED` in the logs).

#### Identity peppers and data keys

`IDENTITY_EMAIL_PEPPER`, `IDENTITY_TOKEN_PEPPER`, `IDENTITY_API_KEY_PEPPER`, `IDENTITY_DEVICE_ID_KEY` and `IDENTITY_DATA_KEY` (identity) and `NOTIFICATIONS_EMAIL_PEPPER` (notifications) are `generated_secrets` of their `service-base` stack. They protect stored data: changing one makes the existing hashes or encryption unreadable, so Terraform writes them once and never changes them (`secret_string_wo_version = 1`). They are not rotated in place. If one is compromised, treat it as an incident: invalidate sessions and API keys, and plan a migration that recomputes every value with the new one.

#### Database credentials

The `<service>_owner` and `<service>_app` passwords are secrets of the `data` stack, which its rotation Lambda rotates every 30 days; only RDS Proxy, the rotation and the bootstrap Lambdas read them. Services never see them: they reach RDS Proxy with IAM tokens (`DB_AUTH=iam`), and the proxy follows the rotation by itself. A rotation needs no restart; check `GET /health/ready` afterwards.

#### OpenObserve root user

The `platform` stack writes the root password and the OTLP headers built from it once, from an ephemeral value, so neither is in its state. To change them, put a new version of the secret with both keys (`ZO_ROOT_USER_PASSWORD`, and `OTLP_HEADERS` as `Authorization=Basic%20<base64 of email:password>`), change the root password in OpenObserve to the same value, then force a new deployment of every Fargate service and apply the `service` stacks of the Lambda functions, so they start new execution environments: each process reads `OTEL_EXPORTER_OTLP_HEADERS` at start, through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda.

#### X-Origin-Verify

The `platform` stack owns it, CloudFront sends it from the `edge` stack, and the real-time listener rule of each `service` stack with `realtime` requires it. Bump `origin_verify_secret_version`, apply `platform`, apply the `service` stacks with `realtime`, wait at least 5 minutes and apply `edge`: the previous value moves to `AWSPREVIOUS`, the authorizer and the real-time listener rules accept both, and the authorizer reloads the secret every 5 minutes. Do not rotate again before applying `edge`.

### Rotate the identity signing keys

Identity signs access tokens with ES256. The keys live in the `IDENTITY_SIGNING_KEYS` variable, which in AWS comes from the `<name_prefix>/identity/identity-signing-keys` secret of identity's `service-base` stack, declared in its `task_secrets`. The other services verify with the public JWKS (`GET /v1/auth/jwks`) and never see the private key.

#### The first keys

`service-base` creates the secret empty, because a private key generated by Terraform would land in its state. The `identity:signing-keys` one-off task fills it: identity's `service-base` tfvars declare it in `one_off_tasks` with phase `before_migrate` and `fills = ["IDENTITY_SIGNING_KEYS"]`, and the pipeline registers it from the `one_off_tasks` output and runs it after that stack's apply and before `migrate` and the `service` apply, while the secret has no version. The task gets only `AWS_REGION` and `IDENTITY_SIGNING_KEYS_SECRET_ARN`, because ECS would not start a task that reads an empty secret. On that secret the one-off role may only describe it and put a version, never read it. It writes one new `active` key when the secret has no value, and leaves a secret that already holds keys unchanged, so it runs on every deploy and never undoes a rotation. Locally, `pnpm nx run identity:signing-keys` runs it against LocalStack with those two variables.

Once filled, the keys change only by the rotations below.

#### How the keys are read

`IDENTITY_SIGNING_KEYS` is a JSON array of private P-256 JWKs (`kty: EC`, `crv: P-256`, `d`, `x`, `y`), each with its `kid` and an optional `status`:

| `status`    | Signs new tokens | Published in the JWKS | Use                                                              |
| ----------- | ---------------- | --------------------- | ---------------------------------------------------------------- |
| `active`    | Yes              | Yes                   | The current key. There must be exactly one.                      |
| `verifying` | No               | Yes                   | The key coming in before activation or going out after rotation. |
| `retired`   | No               | No                    | A compromised or expired key.                                    |

Without `status`, the first key in the array is the active one and the rest are `verifying`. Identity does not start if there is not exactly one active key or if two keys repeat a `kid`.

#### Timings that matter

| Timing                      | Value                                      | Where it comes from                                            |
| --------------------------- | ------------------------------------------ | -------------------------------------------------------------- |
| Access token lifetime       | Between 10 and 15 min (`ACCESS_TOKEN_TTL`) | Identity configuration                                         |
| JWKS cache in each service  | 5 min                                      | `RemoteJwksKeySource.TTL_MS` in `@platform/auth`               |
| Reload for an unknown `kid` | At most one every 30 s                     | `RemoteJwksKeySource.MIN_RELOAD_MS`                            |
| JWKS HTTP cache             | `Cache-Control: public, max-age=300`       | Response of `GET /v1/auth/jwks`                                |
| Overlap of the outgoing key | 30 min                                     | This runbook: covers the maximum token lifetime plus the cache |

#### Planned rotation

It takes three deployments. Between each one, respect the stated wait.

1. **Generate the new key** on a trusted machine, never in CI or in a chat:

   ```sh
   node -e "const c=require('node:crypto');const {privateKey}=c.generateKeyPairSync('ec',{namedCurve:'P-256'});console.log(JSON.stringify({...privateKey.export({format:'jwk'}),kid:c.randomBytes(8).toString('base64url'),status:'verifying'}))"
   ```

2. **Publish it as `verifying`.** Put a new version of the secret with the JWK at the end of the array, without touching the active key, and deploy identity: a Fargate task reads the secret when it starts and a Lambda execution environment when it is created, so the deploy is what loads the new array. Check that `GET /v1/auth/jwks` lists both `kid` values. Wait at least 5 minutes so every service has the new JWKS in its cache.
3. **Activate it.** Change the new key to `active` and the previous one to `verifying`, and deploy. From then on new tokens carry the new `kid` and the previous ones keep verifying.
4. **Retire the previous one.** After 30 minutes, change the previous key to `retired` (or remove it from the array) and deploy. No valid token signed with it remains.

If a step fails, go back to the array from the previous step: as long as the outgoing key stays `verifying`, no token stops verifying.

#### Emergency rotation

When a private key is exposed:

1. Generate a new key as in step 1 of the planned rotation, with `status: 'active'`.
2. In the same secret change, mark the compromised key as `retired` and deploy identity. The JWKS stops publishing it and new tokens are issued with the new key.
3. Restart the other services, or wait 5 minutes, so their JWKS cache stops accepting the retired `kid`. Meanwhile, a token signed with that key still verifies on a replica with the old cache.
4. If there are signs of forged tokens, also revoke by epoch: for each affected user, a super admin or support operator calls `POST /v1/companies/{tenantId}/members/{userId}/sessions/revoke` in backoffice-api, which runs `identity.sessions.revoke-for-user.v1` as compromised; or suspend the tenant; both reject every token issued before the moment of revocation.

Clients do not lose their session: the session token is opaque and does not depend on the signing key, so the next refresh issues an access token with the new key.

#### Checks

- `GET /v1/auth/jwks` responds 200 with the expected `kid` values and never includes `d`.
- Service logs show no spikes of `PLATFORM.AUTH.UNAUTHENTICATED` after each deployment.
- The private key does not appear in the repository, the logs or the terminal history: the secret is edited in Secrets Manager.

### Restore drill

Restores one shard database of an environment to a point in time, on a new RDS instance, and checks that it fits the recovery targets of: RPO 5 minutes, RTO 4 hours. It runs in `staging` once an environment is deployed and then each quarter. "Where each step is proven" at the end says which steps the emulator rehearses. The same steps recover a shard after a bad write or a lost table in any environment; only the last section differs.

The drill never touches the running instance: it creates `<name_prefix>-postgres-restore`, reads it, and deletes it.

#### Before

1. A session with the admin profile of the account (`aws sso login --profile staging-admin`, then `export AWS_PROFILE=staging-admin`) and the region of the environment in `AWS_REGION`.
2. The names of the environment: `name_prefix` from `environments/staging/common.tfvars`, so the instance is `<name_prefix>-postgres`, and the shard to restore, for example `tasks_shard_0` (the `service_databases` output of the `data` stack lists every shard).
3. A marker to recover. Write a row you will look for in the restore, through the API (a task created by an account you sign up, for example), and note its id and the UTC time right after it was written. The restore time `T` is that time plus one minute.
4. The latest restorable time is later than `T`:

   ```bash
   aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres \
     --query 'DBInstances[0].[LatestRestorableTime,BackupRetentionPeriod]'
   ```

   `LatestRestorableTime` trails the present by up to 5 minutes, which is the RPO.

#### Steps

Note the start time: the RTO counts from here.

1. Restore to a new instance in the same subnet group, security groups, parameter group and KMS key as the source, with IAM authentication on:

   ```bash
   aws rds restore-db-instance-to-point-in-time \
     --source-db-instance-identifier <name_prefix>-postgres \
     --target-db-instance-identifier <name_prefix>-postgres-restore \
     --restore-time <T in ISO 8601, UTC> \
     --db-subnet-group-name <name_prefix>-db \
     --vpc-security-group-ids <security group ids of the source instance> \
     --db-parameter-group-name <parameter group of the source instance> \
     --enable-iam-database-authentication \
     --no-multi-az --no-publicly-accessible \
     --deletion-protection --copy-tags-to-snapshot
   aws rds wait db-instance-available --db-instance-identifier <name_prefix>-postgres-restore
   ```

   `aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres` gives the subnet group, the security groups and the parameter group. The restore keeps the KMS key of the source.

2. Give the restored instance a master secret of its own. The restore keeps the master password the source had at `T`, which the rotated secret of the source may no longer hold, so let RDS set a new password and manage it:

   ```bash
   aws rds modify-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --manage-master-user-password --apply-immediately
   aws rds wait db-instance-available --db-instance-identifier <name_prefix>-postgres-restore
   aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres-restore \
     --query 'DBInstances[0].MasterUserSecret.SecretArn'
   ```

   Read that secret only for the next steps; it is deleted with the instance.

3. Reach the restored instance from inside the VPC. Open a shell in a running task of the service with ECS Exec, or forward a local port through it:

   ```bash
   aws ecs execute-command --cluster <name_prefix> --task <task id of the service API> \
     --container <service>-api --interactive --command /bin/sh
   ```

4. Check the shard: connect to the shard database on the restore endpoint as the master user, and confirm that the marker row exists, that no row written after `T` is there, and that the migrations table has the same last migration as the running shard:

   ```sql
   SELECT id, created_at FROM tasks WHERE id = '<marker id>';
   SELECT max(created_at) FROM tasks;
   SELECT name FROM migrations ORDER BY id DESC LIMIT 1;
   ```

   Use the table of the service you restore; the queries above are for `tasks`.

5. Note the end time. The drill passes when the marker is there, nothing after `T` is, and the time from the start to this step is under 4 hours.

6. Delete the restored instance:

   ```bash
   aws rds modify-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --no-deletion-protection --apply-immediately
   aws rds delete-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --skip-final-snapshot --delete-automated-backups
   ```

#### Recovering a shard for real

When the restore is to repair a shard and not a drill, after step 4 copy the shard from the restored instance into the running one instead of deleting it right away:

1. Stop the writes to the shard: scale the API, the workers and the consumers of the service to zero (ECS desired count 0, Lambda reserved concurrency 0). The other services keep running, and their RPCs to this one fail and retry.
2. `pg_dump --format=custom` the shard database from the restore endpoint, and `pg_restore --clean --if-exists` it into the same database on the running instance, through RDS Proxy as the owner role of the service.
3. Run `node migrate.mjs shards` in the migrate task of the service, so the shard has every migration the running code expects.
4. Scale the service back, check it with `GET /health/ready`, and delete the restored instance as in step 6.

#### Done when

- The drill record (date, environment, shard, `T`, start and end times, result) is in the PR or issue that scheduled it.
- No instance named `<name_prefix>-postgres-restore` remains: `aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres-restore` answers `DBInstanceNotFound`.

### Move a tenant

Moves a tenant to another shard group, in the same region or in another one, without losing or repeating writes. The design is in.

#### Before

1. The target group is in `TENANT_MOVE_TARGETS` of the five services, with the region and logical shard of each one, and that shard is registered in the service's directory (`shard_instances`). The migrate task registers the shards of `db_services` on their instance when they are new; it never changes a row, so the move is what places a shard on another instance.
2. If the target is another region: `REGIONS` lists both regions in every service, each process declares its `SERVICE_REGION`, and its `AUTH_ISSUER` is the `issuer` of its region. Identity does not start if `REGIONS` declares regions and `SERVICE_REGION` is missing.
3. Migrations are applied on the target shards (`pnpm nx run <service>:migrate --args="--target=shards"`; inside a deployed image, `node migrate.mjs shards`).
4. The tenant has no sagas in progress: `sync` waits for them to finish and `finalize` fails with `PLATFORM.TENANT_MOVE.TENANT_BUSY` if one shows up.
5. With `TENANT_MOVE_STRATEGY=logical` (local only; deployed environments use `batch`), the source has `wal_level=logical`, the subscription role, locally the image's superuser `platform`, which bypasses RLS, can create subscriptions on the target, and the target can reach the source over the network (`TENANT_MOVE_REPLICATION_HOST` and `_PORT` if it is not the same address).

#### Launch

```bash
pnpm nx run identity:tenant-move -- --tenant=<tenant id> --target=<target group>
```

The command launches the `MoveTenant` saga and runs it until it finishes or pauses; if it pauses, the identity worker resumes it. It prints the move id.

#### Follow

- `tenant_moves` in the identity catalog: `Running`, `Switched`, `CleanedUp` or `Aborted`.
- The saga log on the platform tenant's shard (`saga.instances` and `saga.step_log`).
- During the last round, the tenant's writes wait up to `TENANT_MOVE_MAX_WAIT_MS` and then respond `PLATFORM.SHARDING.TENANT_MIGRATING` with `Retry-After`.

A round that does not catch up with the source responds `PLATFORM.TENANT_MOVE.ROUND_PENDING` and the saga repeats it. If a tenant writes faster than a round copies, raise `TENANT_MOVE_CAUGHT_UP_ROWS` or `TENANT_MOVE_CALL_BUDGET_MS` (each RPC, with its two copy parts, fits within that budget).

#### If it fails

- Before the forward-only `reopen` steps, the saga compensates: `unpoint` points each service that already points to the target back to the source, and `abort` on each service discards the copy, lowers the source barrier and opens the gate. The tenant stays where it was and the move can be launched again.
- `PLATFORM.TENANT_MOVE.VERIFICATION_FAILED`: the target did not end up equal to the frozen source. The saga compensates; check the log for the tables that differed before repeating.
- The `reopen` steps are forward-only: the saga repeats `reopen` until it completes. If it ends up in `RequiresIntervention`, check the service whose `reopen` fails: meanwhile its source stays alive and its barrier stops old writes.

#### Cleanup

After `TENANT_MOVE_GRACE_DAYS` (7 by default), `identity.clean-up-tenant-moves` asks each service to delete the source. It repeats each service with a pause of `TENANT_MOVE_CLEANUP_PAUSE_MS` while it answers that its round is still going, up to `TENANT_MOVE_CLEANUP_MAX_ATTEMPTS` attempts per run; whatever remains is left for the next run. The move becomes `CleanedUp` when all five finish. `PLATFORM.TENANT_MOVE.NOT_SWITCHED` means that service's directory still routes the tenant to the source: do not delete by hand, finish the `switch` first.

#### What does not move

`outbox` and `audit_log` stay on the source. Idempotency keys and processed messages older than their `tenant_id` migrations are covered only up to their TTL.

## Quality and security

The CI, security and tool version decisions are in. The workflows are `.github/workflows/ci.yml` and `.github/workflows/security.yml`.

**CI (`ci.yml`)**

It runs on every PR and every push to `main`. A `changes` job (`dorny/paths-filter`) decides which conditional jobs run. Each job has `timeout-minutes` and minimal permissions.

| Job            | Runs when this changes                                              | What it does                                                                                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `analysis`     | always                                                              | `pnpm install --frozen-lockfile` (and fails if a `node_modules` is left outside the root), `flutter pub get` in `front/`, the structure checks, the generator template check, `pnpm nx affected -t lint typecheck analyze format-check` and `pnpm nx format:check` |
| `build`        | always                                                              | `pnpm nx affected -t build` and the generator smoke test                                                                                                                                                                                                           |
| `unit`         | always                                                              | The backend unit tests with `pnpm nx affected -t test --exclude='tag:lang:dart'`                                                                                                                                                                                   |
| `front`        | `front/**`                                                          | The front tests with `pnpm nx affected -t test` on the Dart projects                                                                                                                                                                                               |
| `e2e`          | `backend/**`, `nx.json`, `package.json`, `pnpm-lock.yaml`, `.nvmrc` | `pnpm nx affected -t e2e`: the platform flow end to end                                                                                                                                                                                                            |
| `test-int`     | `backend/**`, `nx.json`, `package.json`, `pnpm-lock.yaml`, `.nvmrc` | One runner per affected project with a `test-int` target, listed by `test-int-projects`; each runs `pnpm nx run <project>:test-int:ci --coverage`, the unit and container tests of the project together with the 80/80/80/75 threshold                             |
| `guards`       | always                                                              | The language check, the guard, rule and tool tests, the tooling lint and, on a PR, the commit messages                                                                                                                                                             |
| `contracts`    | `backend/libs/contracts`, `front/packages/contracts`, `front/tools` | `pnpm nx run contracts-export:check` and `dart run contracts_gen --check`                                                                                                                                                                                          |
| `web-deferred` | `front/**`                                                          | `flutter build web --release --source-maps` and `front/tools/check_deferred_chunks.dart`                                                                                                                                                                           |
| `terraform`    | `backend/infra/**`                                                  | `terraform fmt`, `tf-validate.ts` (`init -backend=false`, `validate` and `terraform test` of each stack and example), Python tests, `shellcheck` and `tflint`                                                                                                      |
| `ci-ok`        | always                                                              | Aggregates the result of every job                                                                                                                                                                                                                                 |

A change in `ci.yml` turns on every filter. `ci-ok` fails if any job ended in `failure` or `cancelled`; a job skipped by the filter counts as valid. `ci-ok` is the only required check for `main`, so conditional jobs do not block PRs that do not touch them.

The `analysis`, `build`, `unit`, `front` and `e2e` jobs start at the same time, each with its own `.nx/cache` cache, and use `nrwl/nx-set-shas` to compute what is affected against `main`.

**Security (`security.yml`)**

It runs on every PR, every push to `main` and on Mondays at 06:00 UTC:

- **gitleaks** 8.30.1, installed from the release with SHA-256 verification, over the whole history.
- **dependency-review-action** on PRs, with high or critical severity.
- **OSV-Scanner** over `pnpm-lock.yaml` and `front/pubspec.lock`.
- **Trivy** in configuration mode over `backend/infra/terraform`, with `HIGH` and `CRITICAL` severity.
- **CodeQL** for `javascript-typescript`.

**Pinned versions**

- Node: `.nvmrc` at the root (24). pnpm: the `packageManager` field of the root `package.json`.
- npm dependencies: exact version in `package.json` (Nx and git tooling) and `backend/package.json` (the whole backend). `pnpm-workspace.yaml` uses `nodeLinker: hoisted`, so there is a single `node_modules`, at the root.
- Flutter: `front/.flutter-version`. CI reads it and passes it to `subosito/flutter-action`.
- Terraform: `backend/infra/terraform/.terraform-version`.
- Every third-party action is referenced by the full commit SHA, with the version in a comment. Renovate (`renovate.json`, with `helpers:pinGitHubActionDigests`) keeps the SHAs, the dependencies and the Node, Flutter and Terraform versions up to date.

**Git hooks**

- `commit-msg`: commitlint with `@commitlint/config-conventional`.
- `pre-commit`: lint-staged. Prettier formats JS, TS, JSON, Markdown and YAML; ESLint fixes the TypeScript in `backend/` (it also rejects a test outside `__tests__/` and any file in `src/lib/`); `dart format` formats the Dart in `front/`.

**Code standards**

- TypeScript with `strict: true` and ESM with `module: nodenext` (`backend/tsconfig.base.json`). Relative imports name their `.ts` file (`allowImportingTsExtensions`, `rewriteRelativeImportExtensions`; guard `guards/relative-import-ts-extension`).
- ESLint with flat config (`backend/eslint.config.mjs`) and the `@nx/enforce-module-boundaries` rule.
- Prettier with the configuration in `.prettierrc` at the root. Dart is formatted with `dart format` and analyzed with `flutter analyze`.

**Tests**

- Each backend library has its `jest.config.cjs` with `@swc/jest`. The preset (`backend/jest.preset.js`) only looks for tests in `src/**/__tests__/` (`*.spec.ts` and `*.int.spec.ts`) and sets the minimum coverage. Type checking runs separately, in the `typecheck` target.
- Each pub workspace member with a `test/` folder has the `test` target (`flutter test`).
- The saga engine tests simulate the process crashing right after recording a step (`CrashingSagaStore.crashAfterDispatch`, in `__tests__/utils`) and verify that the resumed saga repeats the RPC with the same key and produces a single effect.
- Integration tests (`*.int.spec.ts`) run against real Postgres and Valkey with Testcontainers.

- Each service brings integration tests that start the complete app over HTTP with real PostgreSQL and Valkey (`src/__tests__/*-routes.int.spec.ts`), and identity walks a per-route access matrix. They cover a part of a flow, so they are integration. An end-to-end suite walks one complete business flow of many steps across every service it touches: `backend/e2e/platform-flow` and `backend/e2e/deploy-smoke`.
- `backend/e2e/platform-flow` (`pnpm nx run platform-flow:e2e`) starts the six services in one process, joined by an in-memory bus, and walks through tenant onboarding, tasks, notices, reports, invoice and tenant move, without simulating any platform step.
- `backend/e2e/deploy-smoke` is the HTTP-only suite each deploy outside `prod` runs against the public API: it signs up a new account and reads its emails from the SES test inbox of the `platform` stack. `pnpm nx run emulator:deploy` runs it at the end of the `dev` deploy on the emulator, reading the emails from the inbox queue of the emulated SES; the CI job `emulator-deploy` does the same.
- `backend/infra/scripts` holds what a real deploy runs; `backend/infra/rehearsal` holds the artifact smoke, the emulator and the emulator deploy, which the pipeline never imports (a test fails when it does).

Load tests with k6 against staging are left for after F12.

**AI tools in the repository** (`.claude/`)

- Backend (`backend-*`) and front (`front-*`) skills with the current rules for code, structure, tests, persistence with TypeORM, security and accessibility. Each one declares `paths` and loads on its own when its folder is touched; the entry points are `backend-code` and `front-code`.
- `backend-structure` and `front-structure` come with a `check-structure.mjs` script that checks their rules over the changed files (`--changed`) or over the whole tree (`--all`).
- Hooks: `guard-paths.mjs` rejects a forbidden path before writing (`src/lib/`, a test outside `__tests__/`, a library `package.json`, a `.env`); `format-file.mjs` formats after writing; `verify-on-stop.mjs` runs the structure scripts before an agent finishes.
- Agents: `backend` and `frontend` plan, implement, verify and open the PR the way the owner works, each with the emphasis on its side.

**Repository documentation**: this document, [decisions.md](decisions.md), the skills in `.claude/skills`, the backend and front agents in `.claude/agents`, and the [contribution guide](../CONTRIBUTING.md).

## Platform map

The diagrams summarize what has been built. The details of each piece are in its section.

**Services and how they talk**

```mermaid
flowchart LR
  subgraph Front["Front (Flutter)"]
    WEB["Web shell"]
    MOB["Mobile shell"]
  end
  subgraph Services["Services (one stack per region)"]
    ID["identity"]
    TK["tasks"]
    NT["notifications"]
    RP["reports"]
    BL["billing"]
  end
  subgraph Data["Per service"]
    PG[("PostgreSQL: catalog and shards")]
    VK[("Valkey")]
  end
  BUS{{"SNS and SQS"}}
  WEB -- "HTTP with ApiClient" --> ID & TK & NT & RP & BL
  MOB -- "HTTP with ApiClient" --> ID & TK & NT
  WEB -- "SSE" --> NT
  ID -- "signed internal API" --> BL & NT & TK & RP
  TK & BL & ID -- "events" --> BUS
  BUS -- "queues" --> NT & RP & BL & ID
  RP -- "run command" --> BUS
  ID & TK & NT & RP & BL --> PG
  ID & TK & NT & RP & BL --> VK
```

**Platform libraries**

```mermaid
flowchart BT
  kernel["kernel: ports, clock, ids, errors"]
  primitives["primitives"] --> kernel
  sharding["sharding"] --> kernel
  persistence["persistence"] --> sharding
  scheduling["scheduling"] --> kernel
  internalapi["internal-api"] --> kernel
  messaging["messaging"] --> scheduling
  saga["saga"] --> internalapi
  auth["auth"] --> kernel
  http["http"] --> auth
  realtime["realtime"] --> http
  realtime --> messaging
  quotas["quotas"] --> http
  quotas --> internalapi
  agreements["agreements"] --> http
  agreements --> internalapi
  metering["metering"] --> messaging
  metering --> persistence
  search["search"] --> persistence
  adapters["adapters: postgres, valkey, aws"] --> persistence
  adapters --> messaging
  adapters --> saga
  service["service: runtime of each service"] --> adapters
  service --> http
  service --> saga
  tenantmove["tenant-move"] --> service
```

**A request**

```mermaid
sequenceDiagram
  participant C as Front
  participant H as "@platform/http"
  participant U as Use case
  participant S as ShardRouter
  participant DB as Tenant shard
  participant O as Outbox
  C->>H: request with token (validated against the contract on the client)
  H->>H: authenticates, authorizes, validates with zod and sets tenant and traceId
  H->>U: command
  U->>S: connection with the context key
  S-->>U: shard (or 421 WRONG_REGION with the region URL)
  U->>DB: writes and event in the same transaction
  DB->>O: pending event
  U-->>C: response or Problem Details
  O-->>O: the relay publishes after the commit
```

**An event between services**

```mermaid
sequenceDiagram
  participant T as tasks
  participant B as SNS and SQS
  participant N as notifications
  participant R as notifications real time
  participant F as Front
  T->>B: tasks.task.updated.v1 (from the outbox)
  B->>N: at-least-once delivery
  N->>N: claim in processed_messages on the tenant shard
  N->>N: creates the notification and counts the unread ones
  N->>R: frames on the user's stream
  R-->>F: SSE with id; on reconnect, Last-Event-ID
```

**Sagas**

```mermaid
flowchart LR
  subgraph Onboarding["TenantOnboarding"]
    A1["create tenant"] --> A0["place in tasks, notifications, reports and billing"] --> A2["open billing account"] --> A3["activate tenant"] --> A4["notify the owner"]
  end
  subgraph Deletion["DeleteAccount"]
    D1["suspend user"] --> D2["erase in tasks, notifications, reports and files"] --> D3["erase in identity"]
  end
  subgraph Move["MoveTenant"]
    M1["sync in all five"] --> M2["finalize in all five"] --> M3["point in all five"] --> M3b["reopen in all five (forward-only)"] --> M4["FinishMove"]
    M4 -. "after the grace period" .-> M5["TenantMoveCleanupJob"]
  end
```

Every step of `TenantOnboarding` and `DeleteAccount` has a compensation: a failed onboarding deactivates the tenant, withdraws the welcome from the inbox (an email already sent stays sent), closes the billing account, removes it from the directories and discards it; a failed deletion restores the user in every service and reactivates it. Only the reopen and finish of `MoveTenant` are forward-only: idempotent and repeated until they complete.

**Operation**

[Operating the platform](#operating-the-platform) covers health, jobs, queues and DLQs of each service, moving a tenant, and key and secret rotation.
