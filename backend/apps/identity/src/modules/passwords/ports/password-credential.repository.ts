import type { UserRef } from '@contracts/platform';
import type { PasswordCredential } from '../domain/password-credential.js';

/** Passwords in the user's shard. */
export abstract class PasswordCredentialRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): PasswordCredentialRepository;

  /**
   * Reads the password of a user.
   * @param userId Owner.
   * @returns The credential, or `undefined`.
   */
  abstract find(userId: string): Promise<PasswordCredential | undefined>;

  /**
   * Inserts or replaces the user's password.
   * @param credential Credential to store.
   */
  abstract save(credential: PasswordCredential): Promise<void>;

  /**
   * Deletes the password of a user.
   * @param userId Owner.
   */
  abstract delete(userId: string): Promise<void>;
}
