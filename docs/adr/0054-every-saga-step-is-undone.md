# 0054. Every saga step is undone

- Status: Accepted
- Date: 2026-12-06
- Amends: [ADR 0008](0008-orchestrated-sagas-persistent-log.md) on the pivot, the deadline and the exhausted suspension
- Related: [ADR 0031](0031-reports-billing-identity-sagas.md), [ADR 0032](0032-tenant-moves-and-regions.md)

## Context

A saga had a pivot. The steps before it had a compensation. The steps after it were retried until they completed, so a business error, a protocol violation or an exhausted suspension after the pivot left the saga in `RequiresIntervention` with half of its work done. A step before the pivot whose suspension ran out also asked for intervention instead of undoing the saga. The deadline was optional, so a saga could live longer than participants keep the result of a call, and an uncertain step could no longer be repeated with its key.

## Decision

- There is no pivot. Every step that changes data has a compensation, and its response or the saga state carries what the compensation needs. Erasing personal data marks the user, and the purge job deletes the data after the grace period, so the erase is undone by restoring the mark.
- Any failure of a step that can be undone compensates every finished step in reverse order from the step log:
  - a business error, from the previous step;
  - a protocol violation, from the step itself;
  - a suspension that runs out, from the step itself, with `PLATFORM.SAGA.RETRIES_EXHAUSTED`;
  - the saga deadline, from the step itself when it is uncertain, also while the saga is suspended. The next attempt of a suspended step is never scheduled after the deadline.

  Only a failing compensation ends in `CompensationFailed` or `RequiresIntervention`.

- The one exception is a forward-only step (`.forwardOnly()`). Its call is idempotent and it is retried until it completes, past the deadline. A business error, a protocol violation or an exhausted suspension asks for intervention. Only the last steps of a saga can be forward-only. Today only the directory switch and the finish of `MoveTenant` are forward-only.
- Every saga has a lifetime: `SagaDefinition.maxLifetimeMs`, one day by default. A start can shorten it with `deadlineMs`, never lengthen it. At startup the validator rejects a saga whose lifetime plus `maxSuspendAgeMs` does not fit in `participantRetentionMs`, the time participants keep the result of a call (`ProcessedCallRetentionJob`, seven days by default). This issue is `lifetime-exceeds-retention`.

## Consequences

- `TenantOnboarding` and `DeleteAccount` are undone entirely: the tenant is deactivated and discarded, and the user is restored in every service and reactivated.
- `MoveTenant` stays one saga; [ADR 0055](0055-pointing-a-moved-tenant-is-undone.md) makes its pointing undoable and leaves only reopening writes forward-only.
- A step that keeps failing no longer waits for a person while the earlier steps hold their effects: the saga undoes itself and reports `RETRIES_EXHAUSTED`.
