# 0055. Pointing a moved tenant is undone

- Status: Accepted
- Date: 2026-12-06
- Amends: [ADR 0032](0032-tenant-moves-and-regions.md) on the `switch` call
- Related: [ADR 0054](0054-every-saga-step-is-undone.md)

## Context

After [ADR 0054](0054-every-saga-step-is-undone.md), the `switch` step of every service was forward-only. It pointed the directory to the target and opened writes in one call, so a service that could not point to the target left the move half switched until a person stepped in.

## Decision

- Each service's `switch` call is split in three calls. They replace `<service>.tenant-move.switch.v1`:
  - `<service>.tenant-move.point.v1` readies the copy (target region and fences), marks the source fence as switched and points the directory to the target. The write gate stays closed, so nothing is written to the target yet. Its compensation is `unpoint`.
  - `<service>.tenant-move.unpoint.v1` points the directory back to the source and clears the switched mark, so `abort` can lower the fence and reopen the source. Its input is `TenantMoveReturn`: the move plus the shard group and region the tenant lived in.
  - `<service>.tenant-move.reopen.v1` opens the write gate on the target and runs the service listener. It is forward-only.
- `MoveTenant` runs `sync`, `finalize` and `point` in every service, then `reopen` in every service and `FinishTenantMove`. Only the last two are forward-only.
- Identity records where the tenant lives (`sourceGroup`, `sourceRegion`) in the saga state when it starts the move. It reads them from its own directory through `TenantMoves.originOf`. A tenant that does not live in one configured group cannot move, because an undone move could not point it back.

## Consequences

- A failure while pointing, or a deadline that passes before writes reopen, puts every service back on the source and discards the copies.
- The step list of `MoveTenant` changes, so moves in progress must finish or be compensated before this version deploys.
- Splitting the move into a prepare saga and a switch saga is still open: with this change a single saga already undoes everything except reopening writes.
