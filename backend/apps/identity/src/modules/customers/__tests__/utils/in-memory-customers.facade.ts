import { IdentityErrorCode } from '@contracts/identity';
import { IdentityError } from '../../../../shared/errors/identity.error.ts';
import { CustomersFacade } from '../../application/customers.facade.ts';
import type { CustomerRef } from '../../domain/customer-ref.ts';

/** In-memory `CustomersFacade`: only the customers added as active pass, with the permissions given to them. */
export class InMemoryCustomersFacade extends CustomersFacade {
  private readonly active = new Set<string>();
  private readonly granted = new Map<string, readonly string[]>();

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

  /**
   * Sets the permissions of an active customer.
   * @param ref Customer and business.
   * @param permissions Its permissions.
   * @returns This facade.
   */
  grant(ref: CustomerRef, permissions: readonly string[]): this {
    this.granted.set(InMemoryCustomersFacade.key(ref), permissions);
    return this;
  }

  override async permissionsOf(ref: CustomerRef): Promise<readonly string[]> {
    const key = InMemoryCustomersFacade.key(ref);
    return this.active.has(key) ? (this.granted.get(key) ?? []) : [];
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
