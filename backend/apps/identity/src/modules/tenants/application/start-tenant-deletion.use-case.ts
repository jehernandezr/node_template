import { Injectable } from '@nestjs/common';
import type {
  DeleteTenantInput,
  TenantDeletionLaunch,
} from '@contracts/identity';
import { SagaType } from '@contracts/sagas';
import { IdGenerator, TenantId } from '@platform/kernel';
import { IdentitySettings } from '../../../identity.settings.ts';
import { SagaRequests } from '../../../shared/sagas/saga-requests.ts';
import { ChangeTenantStatusUseCase } from './change-tenant-status.use-case.ts';

/**
 * Starts closing a company for good: checks that it can close and starts `DeleteTenant`, which archives its invoices
 * and erases it from every service. The checks run again in the saga's first step, so a member who joins another
 * tenant in between stops it before anything is erased.
 */
@Injectable()
export class StartTenantDeletionUseCase {
  constructor(
    private readonly status: ChangeTenantStatusUseCase,
    private readonly sagas: SagaRequests,
    private readonly ids: IdGenerator,
    private readonly settings: IdentitySettings,
  ) {}

  /**
   * Starts the deletion of a suspended organization.
   * @param input Tenant, the operator who closes it and why.
   * @returns The erasure and its saga.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND`, `IDENTITY.TENANT.NOT_CLOSABLE` or
   *   `IDENTITY.TENANT.MEMBERS_SHARED`, as `ChangeTenantStatusUseCase.assertClosable`.
   */
  async execute(input: DeleteTenantInput): Promise<TenantDeletionLaunch> {
    const tenantId = TenantId.from(input.tenantId).value;
    await this.status.assertClosable(tenantId);
    const launch = {
      erasureId: this.ids.next().toString(),
      sagaId: this.ids.next().toString(),
    };
    await this.sagas.start({
      sagaId: launch.sagaId,
      tenantId,
      requestedBy: this.settings.values.IDENTITY_PLATFORM_TENANT_ID,
      saga: {
        type: SagaType.DeleteTenant,
        state: {
          erasureId: launch.erasureId,
          tenantId,
          requestedBy: input.requestedBy,
          reason: input.reason,
        },
      },
    });
    return launch;
  }
}
