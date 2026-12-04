# 0044. Valkey failure policy

- Status: Accepted
- Date: 2026-11-26
- Revision: 2026-11-30 (the re-check of an open real-time connection and the start-up rejection of in-memory ports; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), I-03 and I-17; built by [correction cycles C6 and C9](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))
- Revision: 2026-12-03 (no default `DEPLOY_ENVIRONMENT` and the in-memory flag store; [2026-12-03 verdict](../audits/2026-12-03-architecture-verdict.md), N-05 and N-18; built by [correction cycle D2](../plan/f12-infra-and-deployment.md#correction-cycles-2026-12-03-verdict))
- Related: [ADR 0021](0021-valkey-adapter.md), [ADR 0026](0026-scheduled-jobs-scheduledjob-joblock.md), [ADR 0022](0022-token-verification-shared-revocation-state.md), [ADR 0032](0032-tenant-moves-and-regions.md)

## Context

ARCHITECTURE promises graceful degradation when Valkey fails, the general review asks for Valkey to be mandatory outside development, and without `VALKEY_HOST` the runtime silently starts with `NullRoutingCache` and an in-process directory channel. Nothing says whether each security check fails open or closed, and production safeguards depend on `NODE_ENV`, which Lambda does not set.

## Decision

- **Configuration.** `DEPLOY_ENVIRONMENT` (`local`, `dev`, `staging`, `prod`) is the only source of environment safeguards. `NODE_ENV` is always `production` in images and decides nothing else. Outside `local`, `VALKEY_HOST` is required and the in-memory and null Valkey adapters (`NullRoutingCache`, the in-process directory channel) are rejected at start-up. Business providers follow [ADR 0046](0046-providers-and-telemetry-per-environment.md): `dev` still allows the fake payment provider and the in-memory push sender. Outside `local`, start-up fails if any platform port resolves to an in-memory or in-process class (`InMemoryCache`, `InMemoryIdempotencyStore`, `InMemoryPresenceTracker`, `InProcessJobLock`, `InMemoryRateLimiter` as the primary limiter, and the `FlagStore` that `FLAGS_STORE=memory` selects). `LocalOnlyAdapters`, which `PlatformRuntimeModule` registers, lists each port with its in-process adapters and resolves them across the modules of the process once every provider exists; each service has a config test that builds its providers with the values Terraform gives it in `dev`, `staging` and `prod`. `DEPLOY_ENVIRONMENT` has no default in a built artifact: a process with `NODE_ENV=production` and no `DEPLOY_ENVIRONMENT` fails at start-up. The local stacks set `local` explicitly.
- **Readiness** does not include Valkey, so a Valkey outage does not take every target out of the load balancer. `HealthRoute.Ready` reports it as `degraded`.
- **At runtime, per check:**

| Use                                                                                     | When Valkey fails                                                                                                     |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Token revocation (`auth:*`), permission version                                         | Closed: 503 `PLATFORM.DEPENDENCY.UNAVAILABLE` (added to `platformErrorCatalog`), retryable                            |
| Replay nonce, MFA attempt counters, account lockout                                     | Closed: 503, retryable                                                                                                |
| Tenant write gate with `TENANT_WRITE_GATE=valkey`                                       | Closed: the write waits and then answers `TENANT_MIGRATING`                                                           |
| Real-time authentication                                                                | Closed: 503, never 401, so the client keeps its session                                                               |
| Revocation re-check of an open real-time connection                                     | Closed after two consecutive failed checks: the connection ends with a retryable close and the reconnect gets 503     |
| Cache, routing cache, Bloom filters                                                     | Open: read from the database                                                                                          |
| Rate limiting                                                                           | Open: per-process limits, behind a circuit breaker                                                                    |
| Feature flags                                                                           | Open: last known value                                                                                                |
| Scheduled job lock (`JobLock`, [ADR 0026](0026-scheduled-jobs-scheduledjob-joblock.md)) | Closed: the run is skipped and the next occurrence tries again                                                        |
| Directory change channel (routing cache invalidation)                                   | Open: routing reads go to the database while Valkey is down, and the routing cache is flushed when the breaker closes |
| Real-time stream and presence                                                           | Open: no live frames; the inbox still has every notification                                                          |

- Every Valkey call has a deadline and a circuit breaker, so an outage adds no more than the deadline to a request.

## Consequences

### Positive

- A Valkey outage cannot let a revoked token or a replayed request through.
- Reads and public traffic keep working while Valkey recovers.

### Costs

- Authenticated writes that check revocation fail while Valkey is down.
- Each check above needs a test with Valkey stopped.

## Alternatives considered

- Fail open everywhere: a Valkey outage would revive revoked sessions.
- Valkey in readiness: one Valkey failure would empty every target group.
