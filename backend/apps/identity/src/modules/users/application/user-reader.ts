import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { EmailFingerprinter } from '../ports/email-fingerprinter.ts';
import { LookupStatus } from '../domain/lookup-status.enum.ts';
import { UserDirectory } from '../ports/user-directory.ts';
import type { UserSnapshot } from '../domain/user-snapshot.ts';
import type { UserState } from '../domain/user.ts';
import { UserRepository } from '../ports/user.repository.ts';

/** User reads: by email from the catalog and by reference from their shard. */
@Injectable()
export class UserReader {
  constructor(
    private readonly users: UserRepository,
    private readonly directory: UserDirectory,
    private readonly fingerprints: EmailFingerprinter,
  ) {}

  /**
   * Looks a user up by email through the catalog index.
   * @param email Email to find.
   * @returns The user, or `null`.
   */
  async findByEmail(email: string): Promise<UserSnapshot | null> {
    const lookup = await this.directory.findByFingerprint(
      this.fingerprints.fingerprint(normalizeEmail(email)),
    );
    if (lookup === null || lookup.status !== LookupStatus.Active) {
      return null;
    }
    return this.find(lookup);
  }

  /**
   * Reads a user that must exist.
   * @param ref User to read.
   * @returns The user.
   * @throws IdentityError `IDENTITY.USER.NOT_FOUND` if it does not exist.
   */
  async getByRef(ref: UserRef): Promise<UserSnapshot> {
    const user = await this.find(ref);
    if (user === null) {
      throw new IdentityError(IdentityErrorCode.UserNotFound);
    }
    return user;
  }

  /**
   * Finds the home tenant of a user in the catalog.
   * @param userId User to find.
   * @returns Its reference, or `null`.
   */
  async refOf(userId: string): Promise<UserRef | null> {
    const lookup = await this.directory.findByUserId(userId);
    return lookup === null || lookup.status !== LookupStatus.Active
      ? null
      : { userId: lookup.userId, homeTenantId: lookup.homeTenantId };
  }

  /**
   * Finds the home tenant of a user that must exist.
   * @param userId User to find.
   * @returns Its reference.
   * @throws IdentityError `IDENTITY.USER.NOT_FOUND` if the user does not exist.
   */
  async requireRef(userId: string): Promise<UserRef> {
    const ref = await this.refOf(userId);
    if (ref === null) {
      throw new IdentityError(IdentityErrorCode.UserNotFound);
    }
    return ref;
  }

  private async find(ref: UserRef): Promise<UserSnapshot | null> {
    const user = await this.users.forUser(ref).find(ref.userId);
    return user === null ? null : UserReader.snapshotOf(user.snapshot());
  }

  /**
   * Builds the snapshot other modules read from a user state.
   * @param state Stored user.
   * @returns The snapshot.
   */
  static snapshotOf(state: UserState): UserSnapshot {
    return {
      id: state.id,
      homeTenantId: state.homeTenantId,
      email: state.email,
      ...(state.emailVerifiedAt === undefined
        ? {}
        : { emailVerifiedAt: state.emailVerifiedAt }),
      status: state.status,
      displayName: state.displayName,
      locale: state.locale,
      ...(state.lastTenantId === undefined
        ? {}
        : { lastTenantId: state.lastTenantId }),
    };
  }
}
