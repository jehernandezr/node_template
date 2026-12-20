import type { CustomerRef } from '../domain/customer-ref.ts';

/**
 * What `customers` offers the other modules: sessions check that a customer can keep their session, and the auth
 * module reads a customer's permissions.
 */
export abstract class CustomersFacade {
  /**
   * Checks that the customer still has an active account, or is a guest not yet claimed, at their business.
   * @param ref Customer and business.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account does not exist, is unverified or was claimed.
   */
  abstract assertActive(ref: CustomerRef): Promise<void>;

  /**
   * The permissions a customer has now at their business; an unknown or inactive customer, or a guest, has none.
   * @param ref Customer and business.
   * @returns The permissions, sorted.
   */
  abstract permissionsOf(ref: CustomerRef): Promise<readonly string[]>;
}
