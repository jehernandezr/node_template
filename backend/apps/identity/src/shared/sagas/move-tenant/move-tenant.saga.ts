import { FinishTenantMoveRpc } from '@contracts/identity';
import type { TenantMoveRef, TenantMoveReturn } from '@contracts/platform';
import { SagaType, TENANT_MOVE_PARTICIPANTS } from '@contracts/sagas';
import { Saga } from '@apps/sagas/engine';
import { TenantMoveErrorCode } from '@platform/tenant-move';

/** The move and where the tenant lived before it. */
export type MoveTenantState = TenantMoveReturn;

/**
 * Move of a tenant to another shard group, in its region or another one. First each service copies with writes open
 * until it catches up with the source (`sync`) and then closes its gate, raises the barrier of the source shard, copies
 * the last round and verifies (`finalize`); `abort` undoes both, discarding the copy and reopening writes on the
 * source. Then each service points its directory to the target with writes still closed (`point`), starting with
 * identity; `unpoint` undoes it with the group and region the tenant lived in, which is safe because nothing was written
 * to the target yet. Reopening writes on the target (`reopen`) and recording the move as switched are forward-only:
 * they are retried until they complete instead of being undone. Only then does the grace period run before cleaning
 * the source. A pending round of `sync` or `finalize` is progress and does not spend suspensions; the saga's deadline
 * (`TENANT_MOVE_DEADLINE_MS`) bounds the steps that can be undone and, if it expires, the saga compensates.
 */
export class MoveTenantSaga extends Saga<MoveTenantState> {
  readonly type = SagaType.MoveTenant;

  protected override define(): void {
    const participants = TENANT_MOVE_PARTICIPANTS;
    for (const service of participants) {
      this.step(service.tenantMoveSync, {
        input: MoveTenantSaga.ref,
        progressOn: [TenantMoveErrorCode.RoundPending],
      });
    }
    for (const service of participants) {
      this.step(service.tenantMoveFinalize, {
        input: MoveTenantSaga.ref,
        progressOn: [TenantMoveErrorCode.RoundPending],
      });
    }
    for (const service of participants) {
      this.step(service.tenantMovePoint, {
        input: MoveTenantSaga.ref,
        compensationInput: (state) => ({
          ...MoveTenantSaga.ref(state),
          sourceGroup: state.sourceGroup,
          sourceRegion: state.sourceRegion,
        }),
      });
    }
    for (const service of participants) {
      this.step(service.tenantMoveReopen, {
        input: MoveTenantSaga.ref,
        forwardOnly: true,
      });
    }
    this.step(FinishTenantMoveRpc, {
      input: MoveTenantSaga.ref,
      forwardOnly: true,
    });
  }

  private static ref(state: MoveTenantState): TenantMoveRef {
    return {
      moveId: state.moveId,
      tenantId: state.tenantId,
      targetGroup: state.targetGroup,
      targetRegion: state.targetRegion,
    };
  }
}
