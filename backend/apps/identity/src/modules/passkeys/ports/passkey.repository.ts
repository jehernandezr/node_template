import type { UserRef } from '@contracts/platform';
import type { Passkey } from '../domain/passkey.js';

/** Passkeys in the user's shard. */
export abstract class PasskeyRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): PasskeyRepository;

  /**
   * Reads every registered authenticator a user can sign in with.
   * @param userId Owner.
   * @returns Its passkeys.
   */
  abstract list(userId: string): Promise<readonly Passkey[]>;
  /**
   * Reads a passkey by its credential id.
   * @param userId Owner.
   * @param credentialId Credential id.
   * @returns The passkey, or `undefined`.
   */
  abstract findByCredential(
    userId: string,
    credentialId: string,
  ): Promise<Passkey | undefined>;
  /**
   * Stores a new passkey.
   * @param passkey Passkey to store.
   */
  abstract insert(passkey: Passkey): Promise<void>;
  /**
   * Saves the changes of a passkey.
   * @param passkey Passkey read earlier and changed.
   */
  abstract update(passkey: Passkey): Promise<void>;
  /**
   * Deletes a passkey.
   * @param userId Owner.
   * @param passkeyId Passkey to delete.
   * @returns The deleted passkey, or `undefined`.
   */
  abstract delete(
    userId: string,
    passkeyId: string,
  ): Promise<Passkey | undefined>;
}
