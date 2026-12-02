# 0029. Cross-tenant maintenance with RLS and search per shard

- Status: Accepted
- Date: 2026-11-22
- Revision: 2026-11-30 (platform tables and RLS; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), I-11; built by [correction cycle C7](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))
- Related: [ADR 0023](0023-identity-data-routing.md), [ADR 0024](0024-typeorm-persistence-sharding-persistent-sagas.md)

## Context

Tenant tables have RLS forced by `app.tenant_id` and the service role does not have `BYPASSRLS`. Some jobs walk every tenant in a shard: purging deleted tasks and deleting a user's data in every tenant where they wrote. Without a tenant in the session, RLS shows no rows, and the shard directory does not offer the list of tenants in a shard. In addition, the base for tenant table repositories lived inside identity and `tasks` needed it as well. Separately, `@platform/search` needs to store the text and the vector of each document.

## Decision

- `TenantIsolatedRepository` and `TenantIsolationSql` move to `@platform/persistence`. Reads outside a transaction go to the replica inside a read-only transaction with the tenant set; `readPrimary` is kept for what must see freshly committed data.
- A table that needs it adds `TenantIsolationSql.allowMaintenance`: a policy that lets through the transaction marked with `app.maintenance = on`. Only `TenantMaintenanceSession` marks it, and it is only valid inside that transaction.
- `@platform/search` stores the documents in `search_documents`, a table per shard with RLS per tenant, a `tsvector` column generated with the configured language and a pgvector vector. Both modes (`SEARCH_MODE`) use the same table, so switching modes requires no migration. The `vector` extension is created by whoever provisions the database, because the service role cannot create extensions.
- **Platform tables and RLS.** The saga store binds the saga tenant in `app.tenant_id` for every query of one saga, recovery runs in a `TenantMaintenanceSession` beside moves (it may resume the move saga itself, so it does not enter through the relocation barrier and leaves out fenced tenants instead) and retention in a `TenantMaintenanceSession`, and the open saga count of a move runs in a tenant session. Row security on `saga.instances` (tenant and maintenance policies) and `saga.step_log` (an entry is visible when its instance is) is a `MigrationPhase.Contract` migration of a later release ([ADR 0043](0043-deploy-migrations-and-rollback.md)): the previous release reads the saga tables outside a tenant session and would see no rows. A suite runs the saga store contract as a role subject to those policies. `outbox`, `idempotency_keys`, `processed_messages`, `tenant_write_fences`, `tenant_move_checkpoints` and the catalog tables are exempt, because they are read before a tenant is known or across tenants by design, and so is `audit_log`, which only the audit trigger writes and no service query reads. A service may exempt a table that holds one key's rows across tenants by design, such as identity's `user_tenants`. Each service app test walks its migrated shards and fails on a table with a `tenant_id` column that has neither forced row security with a policy nor an entry in this list; until the contract release, `saga.instances` is on it.

## Consequences

Positive:

- Purges and user deletions run with the service role, without one more privileged role.
- RLS is still the second barrier of every normal query.

Costs:

- A query inside a maintenance transaction sees every tenant in the shard: that code lives only in the maintenance adapters and is tested against real PostgreSQL.
- In hybrid mode the vector is computed at indexing time, inside the write transaction; with a remote embeddings provider indexing will have to happen after the commit.

## Alternatives considered

- A role with `BYPASSRLS` for the jobs: another credential to rotate and distribute.
- Walking the tenants of each shard: the directory does not list them per shard and the query grows with the number of tenants.
