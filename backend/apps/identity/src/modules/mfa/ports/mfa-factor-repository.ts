import type { UserRef } from '@contracts/platform';
import type { MfaRecovery } from '../domain/mfa-recovery.ts';
import type { TotpFactor } from '../domain/totp-factor.ts';

/** Second-factor data of a user, in their shard. */
export abstract class MfaFactorRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): MfaFactorRepository;

  /**
   * Reads the TOTP factor of a user.
   * @param userId User.
   * @returns The factor, or `undefined` if it is not enrolled.
   */
  abstract findTotp(userId: string): Promise<TotpFactor | undefined>;

  /**
   * Stores the TOTP factor of a user.
   * @param factor Factor to store.
   */
  abstract saveTotp(factor: TotpFactor): Promise<void>;

  /**
   * Removes the TOTP factor of a user.
   * @param userId User.
   */
  abstract deleteTotp(userId: string): Promise<void>;

  /**
   * Replaces the recovery codes with the new digests.
   * @param userId User.
   * @param hashes Digests of the new codes.
   */
  abstract replaceRecoveryCodes(
    userId: string,
    hashes: readonly string[],
  ): Promise<void>;

  /**
   * Counts the unused recovery codes.
   * @param userId User.
   * @returns How many codes are left.
   */
  abstract countRecoveryCodes(userId: string): Promise<number>;

  /**
   * Marks the code with that digest as used.
   * @param userId User.
   * @param hash Digest of the code.
   * @param at Instant of use.
   * @returns `false` if it does not exist or was already used.
   */
  abstract useRecoveryCode(
    userId: string,
    hash: string,
    at: Date,
  ): Promise<boolean>;

  /**
   * Holds the recovery lock of a user until the open transaction ends, so the recovery starts of one user run one
   * after the other. It must be called inside a transaction.
   * @param userId User.
   */
  abstract lockRecoveries(userId: string): Promise<void>;

  /**
   * Stores a new pending recovery without a device.
   * @param recovery Recovery to store.
   */
  abstract insertRecovery(recovery: MfaRecovery): Promise<void>;

  /**
   * Reads the pending recovery of a user.
   * @param userId User.
   * @returns The pending recovery, or `undefined` if there is none.
   */
  abstract findPendingRecovery(
    userId: string,
  ): Promise<MfaRecovery | undefined>;

  /**
   * Finds a recovery by the digest of its emailed token.
   * @param userId User.
   * @param tokenHash Digest of the token.
   * @returns The recovery, or `undefined` if there is none.
   */
  abstract findRecoveryByToken(
    userId: string,
    tokenHash: string,
  ): Promise<MfaRecovery | undefined>;

  /**
   * Counts the recoveries requested since an instant.
   * @param userId User.
   * @param since Start of the window.
   * @returns How many were requested.
   */
  abstract countRecoveriesSince(userId: string, since: Date): Promise<number>;

  /**
   * Updates a recovery with optimistic locking.
   * @param recovery Changed recovery.
   */
  abstract updateRecovery(recovery: MfaRecovery): Promise<void>;

  /**
   * Deletes a recovery whose link never reached the user, so it neither blocks a new one nor lengthens the next wait.
   * @param userId User.
   * @param id Recovery to delete.
   */
  abstract deleteRecovery(userId: string, id: string): Promise<void>;

  /**
   * Cancels every pending recovery of the user.
   * @param userId User who just proved a second factor.
   * @returns How many recoveries were cancelled.
   */
  abstract cancelPendingRecoveries(userId: string): Promise<number>;

  /**
   * Deletes every factor, recovery code and recovery of a user whose account is being erased.
   * @param userId User.
   */
  abstract forget(userId: string): Promise<void>;
}
