import type { AccessTokenInput } from '../domain/access-token-input.ts';
import type { CustomerTokenInput } from '../domain/customer-token-input.ts';
import type { IssuedAccessToken } from './issue-access-token.use-case.ts';

/** Issues the access tokens of a session for the modules that open or refresh one. */
export abstract class TokensFacade {
  /**
   * Issues an access token for a session.
   * @param input Session, user, tenant and methods.
   * @returns The token and its expiry.
   */
  abstract issue(input: AccessTokenInput): Promise<IssuedAccessToken>;

  /**
   * Issues the access token of a session of a business's customer.
   * @param input Session, customer, business and methods.
   * @returns The token and its expiry.
   */
  abstract issueCustomer(input: CustomerTokenInput): Promise<IssuedAccessToken>;
}
