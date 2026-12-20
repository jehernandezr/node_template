import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  type TenantSummary,
  type UpdateTenantRequest,
} from '@contracts/identity';
import { TransactionManager } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { TenantRepository } from '../ports/tenant.repository.ts';
import { TenantSummaryView } from './tenant-summary-view.ts';

/** Changes the name of the active tenant and whether its business's customers may sign up. */
@Injectable()
export class UpdateTenantUseCase {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * Applies the requested changes to a tenant; a field left out keeps its value.
   * @param tenantId Tenant to change.
   * @param changes New name and customer sign-up mode.
   * @returns The changed tenant.
   */
  async execute(
    tenantId: string,
    changes: UpdateTenantRequest,
  ): Promise<TenantSummary> {
    const tenant = await this.transactions.runInTransaction(async () => {
      const found = await this.tenants.find(tenantId);
      if (found === null) {
        throw new IdentityError(IdentityErrorCode.TenantNotFound);
      }
      if (changes.name !== undefined) {
        found.rename(changes.name);
      }
      if (changes.customerSignUp !== undefined) {
        found.changeCustomerSignUp(changes.customerSignUp);
      }
      if (changes.customerGuests !== undefined) {
        found.changeCustomerGuests(changes.customerGuests);
      }
      if (changes.customerGuestRetentionDays !== undefined) {
        found.changeCustomerGuestRetention(changes.customerGuestRetentionDays);
      }
      if (
        changes.name !== undefined ||
        changes.customerSignUp !== undefined ||
        changes.customerGuests !== undefined ||
        changes.customerGuestRetentionDays !== undefined
      ) {
        await this.tenants.update(found);
      }
      return found;
    });
    return TenantSummaryView.summary(
      TenantSummaryView.snapshot(tenant.snapshot()),
    );
  }
}
