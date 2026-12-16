import { CustomerStatus } from '@contracts/identity';

/** Full state of a customer account, as it is stored. */
export interface CustomerAccountState {
  readonly id: string;
  /** The business the account belongs to. */
  readonly tenantId: string;
  /** Normalized email, unique within the business. */
  readonly email: string;
  readonly displayName: string;
  readonly locale: string;
  readonly status: CustomerStatus;
  /** Argon2id hash of the password. */
  readonly passwordHash: string;
  readonly emailVerifiedAt?: Date;
  readonly createdAt: Date;
  readonly version?: number;
}

/**
 * The account of a customer at one business. The same person may hold accounts at several businesses with the same
 * email: each one is separate, in its business's shard.
 */
export class CustomerAccount {
  private constructor(private state: CustomerAccountState) {}

  /**
   * A new account that waits for its email to be verified.
   * @param state Account data.
   * @returns The account.
   */
  static register(
    state: Omit<CustomerAccountState, 'status' | 'emailVerifiedAt' | 'version'>,
  ): CustomerAccount {
    return new CustomerAccount({
      ...state,
      status: CustomerStatus.PendingVerification,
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
