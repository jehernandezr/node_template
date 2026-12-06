# 0052. Generic shard routing in the repository layer

- Status: Accepted
- Date: 2026-12-05
- Amends: [ADR 0024](0024-typeorm-persistence-sharding-persistent-sagas.md) on `ShardScope`, `requireScope` and the module sharding key, and [ADR 0037](0037-composition-shared-platform-pieces-and-domain-events.md) on `ShardScopes` and the repository base
- Related: [ADR 0023](0023-identity-data-routing.md), [ADR 0032](0032-tenant-moves-and-regions.md)

## Context

Every service sets `requireScope`, so the tenant the entry already put in `RequestContextStore` is ignored and each use case opens a `ShardScope` again: 160 production calls to `inTenantShard` and `inUserShard`. Routing had two sources of truth: `app.tenant_id` came from the request context and `TenantIsolatedRepository` read the scope, and `ShardedSagaScopes` and `TypeOrmSagaStore` could make them disagree. The per-module `forFeature({ sharding: { key } })` was vestigial, and `ShardKey.Custom` was never used.

## Decision

- `RequestContextStore.tenantId` is the single ambient tenant. The entry sets it once and repositories route by themselves; no use case opens a shard.
- A query names a `ShardTarget`: `{ kind: ShardTargetKind.Tenant, tenantId }` or `{ kind: ShardTargetKind.User, user: UserRef }`. `ShardResolver.resolve({ target, access })` is pure: it reads no context, and only the write gate wait remains. `EntityManagerProvider.run({ target, intent }, fn)` takes the target.
- The repository base decides the key kind, all in `@platform/persistence`:
  - `TenantIsolatedRepository` routes by the tenant `forTenant(tenantId)` pinned, else the context tenant, else `PLATFORM.PERSISTENCE.TENANT_REQUIRED`. `forTenant` returns a view of the same repository; nested calls of other repositories keep the context tenant.
  - `UserShardRepository` routes by the user `forUser(ref)` pinned, with no ambient fallback, else `PLATFORM.PERSISTENCE.USER_REQUIRED`. A subclass pins another target with the protected `pin(target)`, such as the configured default tenant of an anonymous flow.
  - `CatalogRepository` reads and writes the catalog.
- Ports used for another tenant or a user declare `forTenant` or `forUser` returning the port type.
- A transaction lives on one shard and binds lazily on its first statement: resolve, write gate, `QueryRunner`, `TenantWriteFence.admit`, `BEGIN`, session settings with the target tenant (`''` for a user target) and the shard guard. A statement for another shard throws `PLATFORM.SHARDING.CROSS_SHARD_TX`. A transaction that ran no statement commits nothing and still runs its hooks. `TypeOrmTransactionManager.managerFor(target, intent)` gives the manager of the open transaction.
- Platform stores (outbox, processed messages, idempotency, saga log) join the bound transaction. Otherwise they route by the `ShardBinding`, the tenant of the message, or the context tenant, else `KEY_MISSING`. `TypeOrmSagaStore` routes by the instance tenant and has `forTenant`.
- Entry openers, platform only, run `TenantContext` over `RequestContextStore.run`:
  - HTTP is unchanged.
  - Message delivery opens the envelope's tenant and actor; `TenantDeliveryContext` is registered for every service.
  - The internal API dispatcher opens the validated `input.tenantId`, else `meta.tenantId`, with the actor of `meta`. `meta.tenantId` is the caller's tenant and namespaces its idempotency key, so an operator saga running in the platform tenant acts on the tenant its input names. The client stamps `meta.tenantId` from its options, else the input's `tenantId`, else the context.
  - `ShardedSagaScopes` runs the saga in its tenant's context, and `SagaEngine.start` writes in the tenant of `options.context`.
  - Jobs run per-tenant items with `TenantFanOut.each(items, tenantOf, fn, job)`: an abort check, each item in its tenant, and a failed item logged and reported with `itemFailed`.
- No known tenant or user is a coded `PlatformError`, never a default shard. An anonymous flow names the configured default tenant.
- The routing tenant, the RLS tenant and the `WHERE` tenant are the same, so a wrong tenant answers "not found", never another tenant's rows.
- The lint rule `guards/no-shard-scope` rejects `ShardScopes`, `ShardScope`, `inTenantShard`, `inUserShard` and `TenantContext` outside `backend/libs/platform`. `backend/eslint.baseline.json` lists the files still to migrate and only shrinks.

### Migration

The platform lands first and every service keeps working: while a `ShardScope` is open it still wins over the context, a request that names a module feature instead of a target is routed by the open scope or the context, and `requireScope` stays. The services then move one by one, and the last step deletes `ShardScope`, `ShardScopes`, `requireScope`, `RepositoryKit.scope`, the module sharding key, strategy and key resolver, and the baseline.

## Consequences

### Positive

- A use case reads as business code: the shard comes from the entry, and another tenant or a user is one `forTenant` or `forUser` call on the port.
- One source of truth for the tenant: routing, RLS and filters cannot disagree.
- A job loop over tenants is one call with abort, isolation and the failure alarm.

### Costs

- An internal operation that touches tenant data needs a top-level `tenantId` in its input or in `meta`, or it fails with `TENANT_REQUIRED`.
- An event payload's tenant must match the envelope's, which the delivery opens.
- During the migration two routing paths coexist, the scope and the context.

## Alternatives considered

- A decorator or registry that declares each repository's key: a second place to keep in sync with the base class, which already knows the key kind.
- Keeping `requireScope` and only moving the scopes into handlers: the call sites move instead of disappearing, and the context and the scope stay two sources.
