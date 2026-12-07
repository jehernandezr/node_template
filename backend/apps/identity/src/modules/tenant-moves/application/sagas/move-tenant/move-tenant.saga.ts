import { FinishTenantMoveCall, IdentitySaga } from '@contracts/identity';
import type { TenantMoveRef, TenantMoveReturn } from '@contracts/platform';
import { SagaDefinition, type SagaFlow } from '@platform/saga';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { TenantMoveParticipants } from './tenant-move-participants.ts';

/** What the move saga carries from step to step: the move and where the tenant lived before it. */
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
export class MoveTenantSaga extends SagaDefinition<MoveTenantState> {
  readonly type = IdentitySaga.MoveTenant;

  protected override define(flow: SagaFlow<MoveTenantState>): void {
    const participants = TenantMoveParticipants.ALL;
    for (const service of participants) {
      flow
        .step(service.tenantMoveSync)
        .input(MoveTenantSaga.ref)
        .progressOn(TenantMoveErrorCode.RoundPending);
    }
    for (const service of participants) {
      flow
        .step(service.tenantMoveFinalize)
        .input(MoveTenantSaga.ref)
        .progressOn(TenantMoveErrorCode.RoundPending);
    }
    for (const service of participants) {
      flow
        .step(service.tenantMovePoint)
        .input(MoveTenantSaga.ref)
        .compensationInput((state) => ({
          ...MoveTenantSaga.ref(state),
          sourceGroup: state.sourceGroup,
          sourceRegion: state.sourceRegion,
        }));
    }
    for (const service of participants) {
      flow
        .step(service.tenantMoveReopen)
        .input(MoveTenantSaga.ref)
        .forwardOnly();
    }
    flow.step(FinishTenantMoveCall).input(MoveTenantSaga.ref).forwardOnly();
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
