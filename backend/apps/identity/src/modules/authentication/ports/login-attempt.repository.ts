import type { UserRef } from '@contracts/platform';
import type { LoginAttempt } from '../domain/login-attempt.js';

/** Log of sign-in attempts, in the user shard. */
export abstract class LoginAttemptRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): LoginAttemptRepository;

  /**
   * A view of the repository for attempts that name no known user, kept in the shard of a tenant.
   * @param tenantId Tenant whose shard keeps them, the region's default one.
   * @returns The view.
   */
  abstract forAnonymous(tenantId: string): LoginAttemptRepository;

  /**
   * Appends an attempt to the monthly partition of the shard in scope, for audit and lockout review.
   * @param attempt Attempt to record.
   */
  abstract record(attempt: LoginAttempt): Promise<void>;

  /**
   * Deletes every attempt of a user, whose account is being erased.
   * @param userId User.
   */
  abstract forget(userId: string): Promise<void>;
}
