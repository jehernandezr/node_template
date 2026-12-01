# 0050. Real-deploy readiness after the simulated deploy

- Status: Accepted
- Date: 2026-11-30
- Related: [ADR 0021](0021-valkey-adapter.md), [ADR 0042](0042-region-and-catalog-model.md), [ADR 0043](0043-deploy-migrations-and-rollback.md), [ADR 0046](0046-providers-and-telemetry-per-environment.md), [ADR 0049](0049-aws-emulator-stack-and-simulated-deploy.md)

## Context

Nothing is deployed to AWS now, and everything must stay deployable later. The simulated deploy of ADR 0049 found two gaps that would stop a real deploy. The platform Valkey adapter opens a standalone `iovalkey` client, while Terraform runs ElastiCache Serverless, which serves the cluster protocol. And no pipeline step writes `shard_instances`: the local smoke stacks and the simulated deploy insert those rows by hand between the catalog migration and the shard migrations. The emulator also runs without TLS, and F12-21 (staging, rollback, drill and `prod` preview) was dropped instead of rehearsed.

## Decision

- **The emulator proves the logic and replaces nothing.** The pipeline, the OIDC roles, the approvals, the secrets and the migrations stay runnable against a real account. A value the emulator changes lives only in `backend/infra/emulator/runtime.json`, with its reason. What only a real account can check is listed in [first-deploy.md](../runbooks/first-deploy.md) and is never marked as proven.
- **Cluster client.** `VALKEY_CLUSTER=true` makes `@platform/adapters-valkey` open an `iovalkey` `Cluster` client, with the cache endpoint as its only seed, TLS, and an IAM token on every node connection. iovalkey also opens the slot refresher and the subscriber by copying a node's options, and a node connect cannot wait for a token, so every connection authenticates with the newest token: reading one older than five minutes renews it, and each node connect requests the next one, well inside the 15 minutes a token is accepted. The factory returns the client once its first connect ends, and the client queues nothing itself. A command or a subscription sent while the client is not ready waits for it: it is sent once the client is ready, or refused as unavailable and never sent. A command the client drops on its way because the server closed the connections waits once more and is sent again, as the standalone client resends it on reconnect. The whole hold, resend included, ends one connect timeout after the call: past that deadline the command is refused unsent, even if the client is ready again. So a routine reconnect, such as the server dropping IAM connections after 12 hours or a serverless scaling event, fails nothing and does not open the breaker, a lost cluster never runs a command long after its caller gave up, and a service whose cache is unreachable at startup still starts with the revocation feed and the directory channel degraded. `service-base` sets it for the serverless cache; `local` and the light emulator profile keep the standalone client. `ValkeyCircuit`, the deadline and the failure policy of [ADR 0044](0044-valkey-failure-policy.md) do not change: each row behaves on the cluster client as on the standalone one, during a reconnect and with the cache lost.
- **One slot per command.** A command or Lua script that touches several keys keeps them in one slot with a hash tag, and a script receives every key through `KEYS`. No adapter scans the keyspace: a set it must walk has an index key under the same tag. The adapter suites run against a three-node cluster and fail on `CROSSSLOT`.
- **Pub/sub.** The directory change channel and the real-time fan-out keep classic pub/sub, which a cluster delivers from any node. Each subscriber is a dedicated cluster connection that subscribes again after a topology change.
- **Shard instance registration.** The migrate entry registers the shards: after the catalog migration and before the shard migrations, it inserts into `shard_instances` one row per logical shard of the service's declaration, which `service-base` passes from `db_services` of `data` ([ADR 0042](0042-region-and-catalog-model.md)). It only inserts: an existing row is never changed or deleted, because moving a shard belongs to a shard move, and a row that names another instance is logged. It runs as `<svc>_owner` in the migrate task, so the pipeline gains no step, and the smoke stacks and the simulated deploy stop inserting by hand.
- **TLS on the emulator.** The emulated PostgreSQL primary, its replica and the Valkey cluster serve TLS with a CA the emulator creates, and refuse a connection without it. The services reach them with `DB_SSL=true` and `VALKEY_TLS=true`, and trust the CA through `NODE_EXTRA_CA_CERTS`, the variable that carries the RDS bundle in AWS.
- **Staging rehearsal (F12-21).** The simulated deploy also runs the `staging` values on a second emulated account: promotion by digest from `dev`, a rollback and a roll forward through `rollback_to`, the restore drill, and the `prod` preview on a third. Its real-AWS form stays in the F12 backlog with its prerequisites.

## Consequences

### Positive

- The Valkey path, the shard directory and TLS run in the simulated deploy as they would in AWS.
- A first real deploy needs no hand-written row and no step outside the pipeline.

### Costs

- Two client modes to test, and every multi-key script must keep one slot.
- IAM authentication and the ACL of the serverless cache, the real RDS CA chain, IAM policies and the GitHub approvals are still proven only in a real account.

## Alternatives considered

- A node-based ElastiCache replication group with a standalone client: it gives up serverless scaling to avoid a client mode the library already has.
- Writing `shard_instances` from the `data` bootstrap Lambda: the catalog tables do not exist until the service migrates.
- A pipeline step that runs SQL: it needs a runner inside the VPC, which ADR 0043 removed.
- Keeping F12-21 dropped: the promotion, the `staging` configuration and the preview would first run in a real account.
