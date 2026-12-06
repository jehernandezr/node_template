import type { UserRef } from '@contracts/platform';
import type { User } from '../domain/user.ts';

/** Users in the user's shard. */
export abstract class UserRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): UserRepository;

  /**
   * Stores a new user.
   * @param user User to store.
   */
  abstract insert(user: User): Promise<void>;

  /**
   * Reads a user.
   * @param userId User to read.
   * @returns The user, or `undefined`.
   */
  abstract find(userId: string): Promise<User | undefined>;

  /**
   * Saves the changes of a user.
   * @param user User read earlier and changed.
   * @throws OptimisticLockError if another write changed the user.
   */
  abstract update(user: User): Promise<void>;
}
