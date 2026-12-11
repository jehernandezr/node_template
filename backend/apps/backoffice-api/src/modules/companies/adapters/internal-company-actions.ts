import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import {
  IdentityErrorCode,
  ReactivateTenantCall,
  SuspendTenantCall,
} from '@contracts/identity';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { CallOutcomeKind, type CallOutcome } from '@platform/primitives';
import { CompanyNotFoundError } from '../../../shared/errors/company-not-found.error.ts';
import { PeerUnavailableError } from '../../../shared/errors/peer-unavailable.error.ts';
import {
  CompanyActions,
  type CompanyAction,
} from '../ports/company-actions.ts';

/**
 * Changes the status of a company through identity's internal calls, sending the operator as actor so identity's
 * audit log records who did it.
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
      SuspendTenantCall.id,
      action.tenantId,
      await this.client.call(
        SuspendTenantCall,
        { tenantId: action.tenantId, reason: action.reason },
        this.options(action),
      ),
    );
  }

  /** {@inheritDoc CompanyActions.reactivate} */
  override async reactivate(action: CompanyAction): Promise<CompanyStatus> {
    return InternalCompanyActions.statusOf(
      ReactivateTenantCall.id,
      action.tenantId,
      await this.client.call(
        ReactivateTenantCall,
        { tenantId: action.tenantId, reason: action.reason },
        this.options(action),
      ),
    );
  }

  private options(action: CompanyAction) {
    return {
      idempotencyKey: this.ids.next().toString(),
      tenantId: action.tenantId,
      actorId: action.operatorId,
    };
  }

  private static statusOf(
    callId: string,
    tenantId: string,
    outcome: CallOutcome<CompanyStatus>,
  ): CompanyStatus {
    if (outcome.kind === CallOutcomeKind.Success) {
      return { tenantId: outcome.value.tenantId, status: outcome.value.status };
    }
    if (
      outcome.kind === CallOutcomeKind.BusinessError &&
      outcome.code === IdentityErrorCode.TenantNotFound
    ) {
      throw new CompanyNotFoundError(tenantId);
    }
    throw new PeerUnavailableError(callId, outcome.kind);
  }
}
