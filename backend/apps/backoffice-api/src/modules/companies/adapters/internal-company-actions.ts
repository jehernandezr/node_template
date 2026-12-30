import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import {
  DeleteTenantRpc,
  IdentityErrorCode,
  ListTenantMoveTargetsRpc,
  ReactivateTenantRpc,
  RevocationReason,
  RevokeUserSessionsRpc,
  StartTenantMoveRpc,
  SuspendTenantRpc,
  type RevokedSessions,
  type TenantDeletionLaunch,
  type TenantMoveLaunch,
  type TenantMoveTargetList,
} from '@contracts/identity';
import {
  InterveneSagaRpc,
  SagasErrorCode,
  type SagaInterventionResult,
} from '@contracts/sagas';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind, type RpcOutcome } from '@platform/primitives';
import { CompanyActionRefusedError } from '../../../shared/errors/company-action-refused.error.ts';
import { CompanyNotFoundError } from '../../../shared/errors/company-not-found.error.ts';
import { MemberNotFoundError } from '../../../shared/errors/member-not-found.error.ts';
import { SagaNotStoppedError } from '../../../shared/errors/saga-not-stopped.error.ts';
import {
  CompanyActions,
  type CompanyAction,
  type MemberAction,
  type MoveAction,
  type SagaAction,
} from '../ports/company-actions.ts';

/**
 * Changes a company through the internal RPCs of the service that owns each change, sending the operator as actor:
 * its status and its members' sessions through identity, whose audit log records who did it, and its stopped sagas
 * through the sagas service.
 */
@Injectable()
export class InternalCompanyActions extends CompanyActions {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc CompanyActions.suspend} */
  override async suspend(action: CompanyAction): Promise<CompanyStatus> {
    return InternalCompanyActions.statusOf(
      SuspendTenantRpc.id,
      action.tenantId,
      await this.client.call(
        SuspendTenantRpc,
        { tenantId: action.tenantId, reason: action.reason },
        this.options(action),
      ),
    );
  }

  /** {@inheritDoc CompanyActions.reactivate} */
  override async reactivate(action: CompanyAction): Promise<CompanyStatus> {
    return InternalCompanyActions.statusOf(
      ReactivateTenantRpc.id,
      action.tenantId,
      await this.client.call(
        ReactivateTenantRpc,
        { tenantId: action.tenantId, reason: action.reason },
        this.options(action),
      ),
    );
  }

  /** {@inheritDoc CompanyActions.interveneSaga} */
  override async interveneSaga(
    action: SagaAction,
  ): Promise<SagaInterventionResult> {
    const outcome = await this.client.call(
      InterveneSagaRpc,
      {
        tenantId: action.tenantId,
        sagaId: action.sagaId,
        intervention: action.intervention,
        reason: action.reason,
      },
      this.options(action),
    );
    if (outcome.kind === RpcOutcomeKind.Success) {
      return outcome.value;
    }
    if (outcome.kind === RpcOutcomeKind.BusinessError) {
      if (outcome.code === SagasErrorCode.SagaNotFound) {
        throw new CompanyNotFoundError(action.tenantId);
      }
      if (outcome.code === SagasErrorCode.SagaNotStopped) {
        throw new SagaNotStoppedError(action.sagaId);
      }
    }
    throw new PeerUnavailableError(InterveneSagaRpc.id, outcome.kind);
  }

  /** {@inheritDoc CompanyActions.move} */
  override async move(action: MoveAction): Promise<TenantMoveLaunch> {
    return InternalCompanyActions.launched(
      StartTenantMoveRpc.id,
      action.tenantId,
      await this.client.call(
        StartTenantMoveRpc,
        {
          tenantId: action.tenantId,
          targetGroup: action.targetGroup,
          requestedBy: action.operatorId,
          reason: action.reason,
        },
        this.options(action),
      ),
    );
  }

  /** {@inheritDoc CompanyActions.delete} */
  override async delete(action: CompanyAction): Promise<TenantDeletionLaunch> {
    return InternalCompanyActions.launched(
      DeleteTenantRpc.id,
      action.tenantId,
      await this.client.call(
        DeleteTenantRpc,
        {
          tenantId: action.tenantId,
          requestedBy: action.operatorId,
          reason: action.reason,
        },
        this.options(action),
      ),
    );
  }

  /** {@inheritDoc CompanyActions.moveTargets} */
  override async moveTargets(tenantId: string): Promise<TenantMoveTargetList> {
    const outcome = await this.client.call(
      ListTenantMoveTargetsRpc,
      { tenantId },
      { idempotencyKey: this.ids.next().toString(), tenantId },
    );
    if (outcome.kind === RpcOutcomeKind.Success) {
      return outcome.value;
    }
    throw new PeerUnavailableError(ListTenantMoveTargetsRpc.id, outcome.kind);
  }

  /** {@inheritDoc CompanyActions.revokeSessions} */
  override async revokeSessions(
    action: MemberAction,
  ): Promise<RevokedSessions> {
    const outcome = await this.client.call(
      RevokeUserSessionsRpc,
      { userId: action.userId, reason: RevocationReason.Compromised },
      this.options(action),
    );
    if (outcome.kind === RpcOutcomeKind.Success) {
      return outcome.value;
    }
    if (
      outcome.kind === RpcOutcomeKind.BusinessError &&
      outcome.code === IdentityErrorCode.UserNotFound
    ) {
      throw new MemberNotFoundError(action.userId);
    }
    throw new PeerUnavailableError(RevokeUserSessionsRpc.id, outcome.kind);
  }

  private options(action: Pick<CompanyAction, 'tenantId' | 'operatorId'>) {
    return {
      idempotencyKey: this.ids.next().toString(),
      tenantId: action.tenantId,
      actorId: action.operatorId,
    };
  }

  private static statusOf(
    callId: string,
    tenantId: string,
    outcome: RpcOutcome<CompanyStatus>,
  ): CompanyStatus {
    if (outcome.kind === RpcOutcomeKind.Success) {
      return { tenantId: outcome.value.tenantId, status: outcome.value.status };
    }
    if (
      outcome.kind === RpcOutcomeKind.BusinessError &&
      outcome.code === IdentityErrorCode.TenantNotFound
    ) {
      throw new CompanyNotFoundError(tenantId);
    }
    throw new PeerUnavailableError(callId, outcome.kind);
  }

  private static launched<T>(
    callId: string,
    tenantId: string,
    outcome: RpcOutcome<T>,
  ): T {
    if (outcome.kind === RpcOutcomeKind.Success) {
      return outcome.value;
    }
    if (outcome.kind === RpcOutcomeKind.BusinessError) {
      if (outcome.code === IdentityErrorCode.TenantNotFound) {
        throw new CompanyNotFoundError(tenantId);
      }
      throw new CompanyActionRefusedError(tenantId, outcome.code);
    }
    throw new PeerUnavailableError(callId, outcome.kind);
  }
}
