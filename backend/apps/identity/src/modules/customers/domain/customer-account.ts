import { CustomerStatus } from '@contracts/identity';

/** Full state of a customer account, as it is stored. */
export interface CustomerAccountState {
  readonly id: string;
  /** The business the account belongs to. */
  readonly tenantId: string;
  /** Normalized email, unique within the business among registered accounts; guests may repeat it. */
  readonly email: string;
  readonly displayName: string;
  readonly locale: string;
  readonly status: CustomerStatus;
  /** Argon2id hash of the password; `null` for a guest, who has none. */
  readonly passwordHash: string | null;
  readonly emailVerifiedAt?: Date;
  /** Verified phone in E.164, unique within the business among registered accounts. */
  readonly phone?: string;
  readonly phoneVerifiedAt?: Date;
  /** The account that took this guest, once claimed. */
  readonly claimedBy?: string;
  readonly claimedAt?: Date;
  readonly createdAt: Date;
  readonly version?: number;
}

/**
 * The account of a customer at one business. The same person may hold accounts at several businesses with the same
 * email: each one is separate, in its business's shard. A guest is a row for one purchase without an account: it has
 * no password, never signs in and is later claimed by the account that verifies the same email.
 */
export class CustomerAccount {
  private constructor(private state: CustomerAccountState) {}

  /**
   * A new account that waits for its email to be verified.
   * @param state Account data.
   * @returns The account.
   */
  static register(
    state: Omit<
      CustomerAccountState,
      | 'status'
      | 'emailVerifiedAt'
      | 'phone'
      | 'phoneVerifiedAt'
      | 'claimedBy'
      | 'claimedAt'
      | 'version'
    > & { readonly passwordHash: string },
  ): CustomerAccount {
    return new CustomerAccount({
      ...state,
      status: CustomerStatus.PendingVerification,
    });
  }

  /**
   * A guest that buys without an account, with the email the business sends the purchase to.
   * @param state Guest data.
   * @returns The guest.
   */
  static guest(
    state: Pick<
      CustomerAccountState,
      'id' | 'tenantId' | 'email' | 'displayName' | 'locale' | 'createdAt'
    >,
  ): CustomerAccount {
    return new CustomerAccount({
      ...state,
      status: CustomerStatus.Guest,
      passwordHash: null,
    });
  }

  /**
   * A new active account whose email an OpenID Connect provider verified: it has no password and signs in through
   * the provider.
   * @param state Account data.
   * @param at Instant of the verification.
   * @returns The account.
   */
  static registerVerified(
    state: Pick<
      CustomerAccountState,
      'id' | 'tenantId' | 'email' | 'displayName' | 'locale' | 'createdAt'
    >,
    at: Date,
  ): CustomerAccount {
    return new CustomerAccount({
      ...state,
      status: CustomerStatus.Active,
      passwordHash: null,
      emailVerifiedAt: at,
    });
  }

  /**
   * Rebuilds an account from its state.
   * @param state Stored account.
   * @returns The account.
   */
  static rehydrate(state: CustomerAccountState): CustomerAccount {
    return new CustomerAccount(state);
  }

  /** UUIDv7 that identifies the customer; the subject of their tokens. */
  get id(): string {
    return this.state.id;
  }

  /**
   * Copies the account state.
   * @returns The account state.
   */
  snapshot(): CustomerAccountState {
    return this.state;
  }

  /**
   * Tells whether the account can sign in and keep its sessions.
   * @returns `true` once the email is verified.
   */
  isActive(): boolean {
    return this.state.status === CustomerStatus.Active;
  }

  /**
   * Tells whether this is a guest not yet claimed, whose session may keep buying.
   * @returns `true` for an unclaimed guest.
   */
  isGuest(): boolean {
    return this.state.status === CustomerStatus.Guest;
  }

  /**
   * Gives the guest to the account that verified the same email. Returns `false` if it is not an unclaimed guest.
   * @param customerId The account that takes the guest.
   * @param at Instant of the claim.
   * @returns Whether it changed.
   */
  claimBy(customerId: string, at: Date): boolean {
    if (!this.isGuest()) {
      return false;
    }
    this.state = {
      ...this.state,
      status: CustomerStatus.Claimed,
      claimedBy: customerId,
      claimedAt: at,
    };
    return true;
  }

  /**
   * Stores a phone whose SMS code the customer confirmed, replacing the previous one. Returns `false` if the account
   * is not active.
   * @param phone Phone in E.164.
   * @param at Instant of the confirmation.
   * @returns Whether it changed.
   */
  verifyPhone(phone: string, at: Date): boolean {
    if (!this.isActive()) {
      return false;
    }
    this.state = { ...this.state, phone, phoneVerifiedAt: at };
    return true;
  }

  /**
   * Activates an account waiting for its email when an OpenID Connect provider verifies that email, and drops the
   * password: whoever set it never proved the email, so it must not open the account. Returns `false` if the account
   * was not waiting.
   * @param at Instant of the verification.
   * @returns Whether it changed.
   */
  verifyEmailThroughProvider(at: Date): boolean {
    if (!this.verifyEmail(at)) {
      return false;
    }
    this.state = { ...this.state, passwordHash: null };
    return true;
  }

  /**
   * Tells whether the account can sign in with a password.
   * @returns `true` when it has one.
   */
  hasPassword(): boolean {
    return this.state.passwordHash !== null;
  }

  /**
   * Marks the email as verified and activates the account. Returns `false` if it was already verified.
   * @param at Instant of the verification.
   * @returns Whether it changed.
   */
  verifyEmail(at: Date): boolean {
    if (this.state.status !== CustomerStatus.PendingVerification) {
      return false;
    }
    this.state = {
      ...this.state,
      status: CustomerStatus.Active,
      emailVerifiedAt: at,
    };
    return true;
  }

  /**
   * Replaces the password hash with one of the same password under current parameters.
   * @param passwordHash New hash.
   */
  rehash(passwordHash: string): void {
    this.state = { ...this.state, passwordHash };
  }

  /**
   * Replaces the password with the hash of another one, such as a new password or the one of a joined login.
   * @param passwordHash Hash of the new password.
   * @returns Whether it changed.
   */
  setPassword(passwordHash: string): boolean {
    if (this.state.passwordHash === passwordHash) {
      return false;
    }
    this.state = { ...this.state, passwordHash };
    return true;
  }
}
