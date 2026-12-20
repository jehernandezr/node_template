import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerPermissions } from './customer-permissions.ts';
import { CustomersFacade } from './customers.facade.ts';

/** What other modules of the service may ask of customers, answered in the same process. */
@Injectable()
export class LocalCustomersFacade extends CustomersFacade {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly permissions: CustomerPermissions,
  ) {
    super();
  }

  override async assertActive(ref: CustomerRef): Promise<void> {
    const account = await this.accounts
      .forTenant(ref.tenantId)
      .find(ref.customerId);
    if (account === null || !(account.isActive() || account.isGuest())) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
  }

  override permissionsOf(ref: CustomerRef): Promise<readonly string[]> {
    return this.permissions.of(ref);
  }
}
