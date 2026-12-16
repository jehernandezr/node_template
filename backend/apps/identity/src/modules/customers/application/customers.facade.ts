import type { CustomerRef } from '../domain/customer-ref.ts';

/** What `customers` offers the other modules: sessions check that a customer can keep their session. */
export abstract class CustomersFacade {
  /**
   * Checks that the customer still has an active account at their business.
   * @param ref Customer and business.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account does not exist or is not active.
   */
  abstract assertActive(ref: CustomerRef): Promise<void>;
}
