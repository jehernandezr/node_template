# 0051. Service and module layout

- Status: Accepted
- Date: 2026-12-04
- Related: [ADR 0015](0015-repository-structure-and-shared-code.md), [ADR 0033](0033-generators-and-openapi.md), [ADR 0039](0039-runtime-matrix-per-service.md), [ADR 0045](0045-edge-domains-and-real-time.md)

## Context

Opening a service did not show how it is built. Entry points (`main.ts`, `lambda.ts`, `worker.ts`, `migrate.ts`, `seed.ts`), the root module, the service definition and folders such as `config/`, `database/`, `auth/`, `security/` and `smoke-account/` sat side by side in `src/`. Inside a module, `presentation/` and `infrastructure/` did not say which way a call goes, `application/` mixed use cases, queries, jobs, facades, commands and sagas in one folder, and many files did not carry the name of their class. `apps/realtime` was a second process for what `notifications` already serves in every deployed environment.

## Decision

### A service

```
apps/<service>/src/
  <service>.service.ts            the service definition: name, config, contract, migrations, sharding, internal API
  <service>-service.module.ts     the root NestJS module: the business modules and the platform modules it uses
  <service>.config.ts             the environment variables of the process
  <service>.settings.ts           the typed settings injected into use cases and adapters
  entrypoints/                    how a process starts: one file per runtime
  shared/                         what the root or two or more modules use
  modules/<module>/
```

- `entrypoints/` holds `http.ts`, `worker.ts`, `lambda.ts`, `migrate.ts` and `instrumentation.ts`, which each entry imports first. A service adds the runtimes it has, such as `tenant-move.ts` in `identity`. The bundler takes every file of the folder except `instrumentation.ts`, and `entrypoints/<name>.ts` becomes `backend/dist/<service>/<name>.mjs`. Adding a runtime is adding a file.
- There is no `config/` and no `database/` folder. A module declares its own migrations and the tables that travel when a tenant moves; the service definition and the root module read them from the module class.

### A module

```
modules/<module>/
  domain/            aggregates, value objects, errors and domain services
  ports/             the abstract ports: what the module needs from outside
  application/       flat: <x>.use-case.ts (reads included), <x>.input.ts, the facade and the classes
                     several use cases share (cursors, views, event publishers);
                     sub-folders only sagas/<saga>/ and __tests__/
  adapters/          flat: the classes that implement a port, a technology prefix and a role suffix
                     (typeorm-task.repository.ts, ses-email.sender.ts);
                     sub-folders only entities/, migrations/ and __tests__/
  handlers/          who calls the module, one file each, the suffix names the kind:
                     *.controller.ts (HTTP), *.internal.ts (internal calls, saga steps included),
                     *.consumer.ts and *.listener.ts (messages), *.job.ts (scheduled), *.task.ts (one-off)
  <module>.module.ts
  index.ts           only when another module needs it: exports its facade and nothing else
```

- `domain/` and `ports/` are the core: they may import each other and neither imports `application/`, `adapters/` or `handlers/`. Inside `domain/`, only a `*.service.ts` or a `*.policy.ts` imports `ports/`.
- `application/` imports `domain/` and `ports/`; `adapters/` imports `ports/`, `domain/` and `application/`; `handlers/` imports `application/` and `domain/`. `check-structure.mjs` enforces the folders and the core rules.
- What goes in each layer: the domain decides what is valid and how the state changes, with no I/O and no transactions; a use case decides the order and the context (transaction, permissions, tenant, idempotency) and asks the domain to decide; HTTP, queues, SQL and providers stay in `handlers/` and `adapters/`. `check-structure.mjs` rejects infrastructure imports in `domain/` and `application/`; the full rule is in the `backend-code` skill and ARCHITECTURE.
- A request or response DTO is an interface, and its zod schema is tied to it with `satisfies z.ZodType<Dto>`.
- An adapter is the implementation of a port. A handler is not an adapter: it does not implement a port, it calls a use case.
- A handler decides nothing. A job that holds logic moves the logic into a use case.
- `handlers/` has no sub-folders, only `__tests__/`; `check-structure.mjs` rejects a sub-folder and a file without a handler suffix.
- A module that only receives calls for the data of another module is a handler of that module, not a module.
- The module class exposes `shardMigrations`, `catalogMigrations` and `tenantMoveManifest` as static members when it has them.

### Names

- One public class per file, and the file is that class in kebab case: `CreateTaskUseCase` lives in `create-task.use-case.ts`, `TypeOrmTaskRepository` in `typeorm-task.repository.ts`, `TasksServiceModule` in `tasks-service.module.ts`. Comparing the file name and the class name without dashes, dots and case gives the same word.
- `check-structure.mjs` enforces it, together with the folders above.

### Processes that are not a service

- `apps/` holds business services only. `apps/realtime` is removed: every process of `notifications` serves real time, and its `realtime` component deploys the same image apart from the API. `REALTIME_HOST`, which chose between the two, goes with it.
- Smoke code and demo data do not live in a service. They move to their own Nx project, which reaches the services through their public and internal APIs. A seed of data the product needs in every environment, such as the region tenants of `identity`, stays as an entry of its service.

## Consequences

### Positive

- The first screen of a service says what it is, how it starts and which modules it has; the first screen of a module says what it is, what it does, what it uses and who calls it.
- A file name finds its class and a class finds its file, and the check keeps it so.

### Costs

- Every service, the generators, the bundler, the lint rules, the Dockerfile and the deploy scripts change in the same wave. Bundle names change from `main.mjs` to `http.mjs`.
- `apps/realtime` and its alternative of ADR 0039 go away; ADR 0039 and ADR 0045 are amended.
