import { UserStatus } from '@contracts/identity';
import { IdGenerator } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import type { UserRef } from '../../../../shared/types/user-ref.type.ts';
import { normalizeEmail } from '../../../../shared/utils/email-normalization.ts';
import { UsersFacade } from '../../application/users.facade.ts';
import type { RegisterUserInput } from '../../domain/register-user-input.ts';
import type { UserSnapshot } from '../../domain/user-snapshot.ts';

/** In-memory users. Stores normalized emails, like the real adapter. */
export class InMemoryUsersFacade extends UsersFacade {
  private readonly users = new Map<string, UserSnapshot>();
  private readonly regions = new Map<string, string>();

  constructor(private readonly ids: IdGenerator = new SequentialIdGenerator()) {
    super();
  }

  add(user: UserSnapshot): this {
    this.users.set(user.id, user);
    return this;
  }

  override async findByEmail(email: string): Promise<UserSnapshot | null> {
    const normalized = normalizeEmail(email);
    return (
      [...this.users.values()].find(
        (user) => normalizeEmail(user.email) === normalized,
      ) ?? null
    );
  }

  override async getByRef(ref: UserRef): Promise<UserSnapshot> {
    const user = this.users.get(ref.userId);
    if (user === undefined) {
      throw new Error('User not found');
    }
    return user;
  }

  override async refOf(userId: string): Promise<UserRef | null> {
    const user = this.users.get(userId);
    return user === undefined
      ? null
      : { userId: user.id, homeTenantId: user.homeTenantId };
  }

  /**
   * Adds a user pending verification, as the public sign-up leaves it.
   * @param input Email, password, name and home tenant.
   * @returns The new user.
   * @throws Error when the email already has a user.
   */
  async register(input: RegisterUserInput): Promise<UserRef> {
    const email = normalizeEmail(input.email);
    if ((await this.findByEmail(email)) !== null) {
      throw new Error('Email already registered');
    }
    const id = this.ids.next().toString();
    this.users.set(id, {
      id,
      homeTenantId: input.homeTenantId,
      email,
      status: UserStatus.PendingVerification,
      displayName: input.displayName,
      locale: input.locale,
    });
    return { userId: id, homeTenantId: input.homeTenantId };
  }

  override async setLastTenant(ref: UserRef, tenantId: string): Promise<void> {
    const user = this.users.get(ref.userId);
    if (user === undefined) {
      throw new Error('User not found');
    }
    this.users.set(ref.userId, { ...user, lastTenantId: tenantId });
  }

  override async relocateHomeTenant(
    homeTenantId: string,
    region: string,
  ): Promise<void> {
    this.regions.set(homeTenantId, region);
  }

  /** The region the index of the users of a home tenant was pointed to. */
  regionOfHomeTenant(homeTenantId: string): string | null {
    return this.regions.get(homeTenantId) ?? null;
  }
}
