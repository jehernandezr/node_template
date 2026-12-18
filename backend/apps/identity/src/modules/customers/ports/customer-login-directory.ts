import type { CustomerLoginJoin } from '../domain/customer-login-join.ts';
import type { CustomerLoginMember } from '../domain/customer-login-member.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';

/** What joins an account to the login of another one. */
export interface CustomerLoginJoinInput {
  /** Id the login takes if the holder has none yet. */
  readonly newLoginId: string;
  /** The account whose login the other one joins. */
  readonly holder: CustomerRef;
  /** The account that joins. */
  readonly joiner: CustomerRef;
  readonly at: Date;
  /** Most accounts a login holds. */
  readonly maxAccounts: number;
}

/**
 * The region's index of joined customer logins, in identity's catalog: which customer accounts, each in the shard
 * of its business, share one login. An account belongs to one login at most.
 */
export abstract class CustomerLoginDirectory {
  /**
   * The login an account belongs to.
   * @param customerId Customer account.
   * @returns The login id, or `null` while the account stands alone.
   */
  abstract loginOf(customerId: string): Promise<string | null>;

  /**
   * The accounts of a login, oldest link first.
   * @param loginId Login.
   * @returns Its accounts.
   */
  abstract members(loginId: string): Promise<readonly CustomerLoginMember[]>;

  /**
   * Joins an account to the holder's login, creating the login with both if the holder has none. Joins to the same
   * login are serialized, so the cap holds under concurrent links.
   * @param input The holder, the account that joins and the cap.
   * @returns How the join ended; nothing changes unless it is `Joined`.
   */
  abstract join(input: CustomerLoginJoinInput): Promise<CustomerLoginJoin>;

  /**
   * Takes an account out of a login. A login left with one account is removed.
   * @param loginId Login.
   * @param customerId Account to take out.
   * @returns `false` if the account was not in that login.
   */
  abstract leave(loginId: string, customerId: string): Promise<boolean>;
}
