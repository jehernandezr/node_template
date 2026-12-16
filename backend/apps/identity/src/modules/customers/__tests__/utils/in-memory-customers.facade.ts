import { IdentityErrorCode } from '@contracts/identity';
import { IdentityError } from '../../../../shared/errors/identity.error.ts';
import { CustomersFacade } from '../../application/customers.facade.ts';
import type { CustomerRef } from '../../domain/customer-ref.ts';

/** In-memory `CustomersFacade`: only the customers added as active pass. */
export class InMemoryCustomersFacade extends CustomersFacade {
  private readonly active = new Set<string>();

  /**
   * Adds an active customer.
   * @param ref Customer and business.
   * @returns This facade.
   */
  add(ref: CustomerRef): this {
    this.active.add(InMemoryCustomersFacade.key(ref));
    return this;
  }

  /**
   * Removes a customer, as if their account were closed.
   * @param ref Customer and business.
   */
  remove(ref: CustomerRef): void {
    this.active.delete(InMemoryCustomersFacade.key(ref));
  }

  override async assertActive(ref: CustomerRef): Promise<void> {
    if (!this.active.has(InMemoryCustomersFacade.key(ref))) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
  }

  private static key(ref: CustomerRef): string {
    return `${ref.tenantId}:${ref.customerId}`;
  }
}
