# Decisions and pending work

The owner's decisions for this repository, newest first, and the pending work in order. Any agent reads this before starting.

## Pending work, in order

1. Docs and agents. Leave very little documentation:
   - `docs/ARCHITECTURE.md`, for backend and frontend, with a unified "Operating the platform" section. Runbook content moves there only when it is still valid.
   - `docs/decisions.md`.
   - The skills, which say how the owner likes things done.
   - Two agents, one for the backend and one for the frontend. Both follow the owner's way of working: pstack, units, local checks, a PR with CI green, updating `decisions.md`. Each puts the emphasis on its side.
   - The generated tables that CI checks (`configuration.md`, `access-matrix.md`, `rule-checks.md`) stay for now. Talk about them again with the owner later.

   Delete every other old document (ADRs, plans, audits, design notes, runbooks) and the other `.claude` agents and workflows, after removing the links and tests that point to them.

2. One folder for the emulator and the local stacks (`infra/local`, `infra/emulator`, `infra/rehearsal`, `backend/docker-compose.yml`), without duplicated configuration.
3. `null` over `undefined` (rule below).
4. Terraform:
   - each service declares its one-off tasks (its `entrypoints/`) and its secrets as data;
   - `service-base` stops naming identity;
   - a deploy step runs billing's seed;
   - `variables_common.tf` is no longer copied into 8 stacks.
5. PaaS: a section in ARCHITECTURE.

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

### Sagas (2026-12-06)

- There is no pivot. Every step that changes data is undone, and its response or the saga state carries what the compensation needs.
- Any failure of a step that can be undone compensates every finished step in reverse: a business error, a protocol violation, retries exhausted (`PLATFORM.SAGA.RETRIES_EXHAUSTED`) or the deadline, also while suspended. The next retry is never scheduled after the deadline. Only a failing compensation ends in intervention.
- The only exception is `.forwardOnly()`: idempotent, retried until done, allowed only at the end of a saga. An exhausted forward-only step asks for intervention.
- Every saga has `maxLifetimeMs`, one day by default; a start can only shorten it. Lifetime plus the longest suspension must fit in the time participants keep a call's result.
- Erasing a user is a soft delete: one mark per user per service, not per row, plus a purge job after a grace period. Restoring removes the mark.
- The tenant move is one saga: `sync`, `finalize` and `point` in every service are undoable (`abort`, `unpoint`), and `reopen` and `FinishTenantMove` are forward-only. It is not split into a prepare saga and a switch saga.
- The saga directory, the start and the status live in `@platform/saga` (`TrackedSagas`) with the `saga_directory` catalog table. Identity keeps only the status route; its old `identity_sagas` table and migrations are gone.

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
- Reads are use cases. Internal calls are `InternalCall` with a `callId`.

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
