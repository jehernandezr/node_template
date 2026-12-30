import { Injectable } from '@nestjs/common';
import { UserRegisteredEvent } from '@contracts/identity';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { IdentitySettings } from '../../../identity.settings.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import { EmailFingerprinter } from '../ports/email-fingerprinter.ts';
import { LookupStatus } from '../domain/lookup-status.enum.ts';
import { UserDirectory } from '../ports/user-directory.ts';
import { UserRepository } from '../ports/user.repository.ts';
import { User } from '../domain/user.ts';

/** Data with which `UserRegistrar.register` creates a user and their initial credential. */
export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly locale: string;
  /** Home tenant: the region's shared tenant or the inviting one. */
  readonly homeTenantId: string;
}

/**
 * Creates a user across the catalog and their shard, which do not share a transaction: reserves the email in the
 * catalog, creates the user, their password and the event in the shard, and activates the reservation. If the shard fails,
 * it releases the reservation; an orphan reservation is swept by `IdentityJob.SweepReservedLookups`.
 */
@Injectable()
export class UserRegistrar {
  constructor(
    private readonly users: UserRepository,
    private readonly directory: UserDirectory,
    private readonly fingerprints: EmailFingerprinter,
    private readonly passwords: PasswordsFacade,
    private readonly transactions: TransactionManager,
    private readonly bus: MessageBus,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly settings: IdentitySettings,
  ) {}

  /**
   * Returns `undefined` if the email already belongs to another user.
   * @param input Email, password, name and home tenant.
   * @param verifiedAt Instant the email was verified, when already proved.
   * @returns The new user, or `null`.
   */
  async register(
    input: RegisterUserInput,
    verifiedAt?: Date,
  ): Promise<UserRef | null> {
    const email = normalizeEmail(input.email);
    const fingerprint = this.fingerprints.fingerprint(email);
    const now = this.clock.now();
    const ref = {
      userId: this.ids.next().toString(),
      homeTenantId: input.homeTenantId,
    };
    const reserved = await this.directory.reserve({
      emailFingerprint: fingerprint,
      userId: ref.userId,
      homeTenantId: ref.homeTenantId,
      region: this.settings.values.SERVICE_REGION,
      status: LookupStatus.Reserved,
      createdAt: now,
    });
    if (!reserved) {
      return null;
    }
    const user = User.register({
      id: ref.userId,
      homeTenantId: ref.homeTenantId,
      email,
      emailFingerprint: fingerprint,
      displayName: input.displayName,
      locale: input.locale,
    });
    if (verifiedAt !== undefined) {
      user.verifyEmail(verifiedAt);
    }
    try {
      await this.transactions.runInTransaction(async () => {
        await this.users.forUser(ref).insert(user);
        await this.passwords.setInitial(ref, input.password);
        await this.bus.publish(
          UserRegisteredEvent,
          {
            userId: ref.userId,
            homeTenantId: ref.homeTenantId,
            registeredAt: now.toISOString(),
          },
          { tenantId: ref.homeTenantId },
        );
      });
    } catch (error) {
      await this.directory.release(fingerprint, ref.userId);
      throw error;
    }
    await this.directory.activate(fingerprint);
    return ref;
  }
}
