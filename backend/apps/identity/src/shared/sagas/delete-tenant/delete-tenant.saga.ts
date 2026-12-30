import { ArchiveTenantInvoicesRpc, BillingErrorCode } from '@contracts/billing';
import { BeginTenantDeletionRpc, DetachTenantRpc } from '@contracts/identity';
import type { TenantErasure } from '@contracts/platform';
import { SagaType, TENANT_MOVE_PARTICIPANTS } from '@contracts/sagas';
import { Saga } from '@apps/sagas/engine';
import { TenantMoveErrorCode } from '@platform/tenant-move';

/** The erasure, the closing tenant, the operator who closes it and why. */
export interface DeleteTenantState extends TenantErasure {
  requestedBy: string;
  reason: string;
}

/**
 * Closing a company for good. Identity marks the suspended organization as being deleted, checking again that it can
 * close; a failure there suspends it again. From then on the steps are forward-only and retried until they complete:
 * billing archives every invoice without an archive as a locked accounting support, identity removes the tenant from
 * its members and frees its slug, and every service erases its rows and directory entry, identity first. Files keeps the documents
 * under a legal lock and indexes them.
 */
export class DeleteTenantSaga extends Saga<DeleteTenantState> {
  readonly type = SagaType.DeleteTenant;

  protected override define(): void {
    this.step(BeginTenantDeletionRpc, {
      input: (state) => ({ tenantId: state.tenantId, reason: state.reason }),
      compensationInput: (state) => ({ tenantId: state.tenantId }),
    });
    this.step(ArchiveTenantInvoicesRpc, {
      input: (state) => ({ tenantId: state.tenantId }),
      progressOn: [BillingErrorCode.InvoiceArchivePending],
      forwardOnly: true,
    });
    this.step(DetachTenantRpc, {
      input: (state) => ({ tenantId: state.tenantId }),
      forwardOnly: true,
    });
    for (const service of TENANT_MOVE_PARTICIPANTS) {
      this.step(service.tenantMoveErase, {
        input: (state) => ({
          erasureId: state.erasureId,
          tenantId: state.tenantId,
        }),
        progressOn: [TenantMoveErrorCode.RoundPending],
        forwardOnly: true,
      });
    }
  }
}
