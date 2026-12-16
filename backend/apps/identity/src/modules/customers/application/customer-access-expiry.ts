import { IdentityErrorCode } from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.ts';

/** The optional expiry of a grant or a group membership, which must lie in the future. */
export class CustomerAccessExpiry {
  /**
   * Reads an expiry from the contract.
   * @param expiresAt ISO instant, or `undefined` for none.
   * @param now Instant of the change.
   * @returns The expiry, or `null` when it never expires.
   * @throws IdentityError `IDENTITY.CUSTOMER_ACCESS.EXPIRY_IN_PAST` if it is not after `now`.
   */
  static future(expiresAt: string | undefined, now: Date): Date | null {
    if (expiresAt === undefined) {
      return null;
    }
    const instant = new Date(expiresAt);
    if (instant.getTime() <= now.getTime()) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessExpiryInPast);
    }
    return instant;
  }
}
