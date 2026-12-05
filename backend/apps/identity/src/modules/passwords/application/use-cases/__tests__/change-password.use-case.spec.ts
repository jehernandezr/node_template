import {
  AuthMethodReference,
  IdentityErrorCode,
  RevocationReason,
  SecurityAlertType,
  UserStatus,
} from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { TestActors } from '@platform/auth/test-utils';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryTransactionManager } from '@platform/messaging/test-utils';
import { UnroutedShardScopes } from '@platform/persistence/test-utils';
import { InMemorySecurityAlerts } from '../../../../alerts/__tests__/utils/index.js';
import { InMemoryMfaFacade } from '../../../../mfa/__tests__/utils/index.js';
import { InMemorySessionsFacade } from '../../../../sessions/__tests__/utils/index.js';
import { InMemoryUsersFacade } from '../../../../users/__tests__/utils/index.js';
import {
  InMemoryPasswordCredentials,
  ListedBreachedPasswords,
  ReversiblePasswordHasher,
} from '../../../__tests__/utils/index.js';
import { ChangePasswordUseCase } from '../change-password.use-case.js';
import { PasswordAcceptance } from '../../password-acceptance.js';
import { PasswordVerifier } from '../../password-verifier.js';

const USER = {
  userId: '01941f29-7c00-7000-8000-000000000021',
  homeTenantId: '01941f29-7c00-7000-8000-000000000022',
};
const SESSION = '01941f29-7c00-7000-8000-000000000041';
const CURRENT = 'the current passphrase of ana 2026';
const NEW_PASSWORD = 'correct horse battery staple 42';
const WRONG = 'a guess that is not the passphrase';
const ALLOWED_FAILURES = 10;

/** Counts the hash comparisons, so a test sees that a refused check never reaches Argon2. */
class CountingHasher extends ReversiblePasswordHasher {
  verifications = 0;

  override async verify(password: string, hash: string): Promise<boolean> {
    this.verifications += 1;
    return super.verify(password, hash);
  }
}

/** The use case over doubles of every port, with one active user whose password is `CURRENT`. */
class ChangeHarness {
  readonly clock = new FixedClock(new Date('2026-11-16T10:00:00.000Z'));
  readonly credentials = new InMemoryPasswordCredentials();
  readonly hasher = new CountingHasher();
  readonly sessions = new InMemorySessionsFacade();
  readonly alerts = new InMemorySecurityAlerts();
  readonly mfa = new InMemoryMfaFacade();
  readonly users = new InMemoryUsersFacade().add({
    id: USER.userId,
    homeTenantId: USER.homeTenantId,
    email: 'ana@example.com',
    status: UserStatus.Active,
    displayName: 'Ana',
    locale: 'es',
  });
  private readonly scopes = UnroutedShardScopes.create();
  readonly change = new ChangePasswordUseCase(
    new PasswordVerifier(
      this.credentials,
      this.hasher,
      this.scopes,
      this.clock,
    ),
    new PasswordAcceptance(new ListedBreachedPasswords()),
    this.mfa,
    this.users,
    this.sessions,
    this.alerts,
    this.scopes,
    new InMemoryTransactionManager(),
  );
  readonly actor: UserActor = {
    ...TestActors.user(USER.homeTenantId),
    userId: USER.userId,
    homeTenantId: USER.homeTenantId,
    sessionId: SESSION,
    authMethods: [AuthMethodReference.Password, AuthMethodReference.Totp],
  };

  constructor() {
    this.credentials.rows.set(USER.userId, {
      userId: USER.userId,
      hash: `${ReversiblePasswordHasher.PREFIX}${CURRENT}`,
      changedAt: this.clock.now(),
    });
  }

  attempt(currentPassword: string): Promise<void> {
    return this.change.execute(this.actor, {
      currentPassword,
      newPassword: NEW_PASSWORD,
    });
  }
}

describe('ChangePassword', () => {
  it('stores the new password, revokes the other sessions and raises an alert', async () => {
    const harness = new ChangeHarness();

    await harness.attempt(CURRENT);

    expect(harness.credentials.rows.get(USER.userId)?.hash).toBe(
      `${ReversiblePasswordHasher.PREFIX}${NEW_PASSWORD}`,
    );
    expect(harness.sessions.revokedForUser).toEqual([
      {
        ref: USER,
        reason: RevocationReason.PasswordChanged,
        except: SESSION,
      },
    ]);
    expect(harness.alerts.raised).toEqual([
      { type: SecurityAlertType.PasswordChanged, user: USER },
    ]);
  });

  it('refuses a wrong current password and counts it against the cap of the user', async () => {
    const harness = new ChangeHarness();

    await expect(harness.attempt(WRONG)).rejects.toMatchObject({
      code: IdentityErrorCode.PasswordCurrentInvalid,
    });
    expect(harness.credentials.rows.get(USER.userId)?.hash).toBe(
      `${ReversiblePasswordHasher.PREFIX}${CURRENT}`,
    );
  });

  it('refuses the eleventh attempt after ten wrong current passwords, even a right one, without comparing it', async () => {
    const harness = new ChangeHarness();
    for (let attempt = 0; attempt < ALLOWED_FAILURES; attempt += 1) {
      await expect(harness.attempt(WRONG)).rejects.toMatchObject({
        code: IdentityErrorCode.PasswordCurrentInvalid,
      });
    }
    const compared = harness.hasher.verifications;

    await expect(harness.attempt(CURRENT)).rejects.toMatchObject({
      code: IdentityErrorCode.MfaTooManyAttempts,
      details: { retryAfterSeconds: expect.any(Number) },
    });
    expect(harness.hasher.verifications).toBe(compared);
    expect(harness.credentials.rows.get(USER.userId)?.hash).toBe(
      `${ReversiblePasswordHasher.PREFIX}${CURRENT}`,
    );
  });

  it('compares at most ten of many concurrent wrong current passwords and refuses the rest', async () => {
    const harness = new ChangeHarness();
    const concurrent = 3 * ALLOWED_FAILURES;

    const outcomes = await Promise.allSettled(
      Array.from({ length: concurrent }, () => harness.attempt(WRONG)),
    );

    const codes = outcomes.map((outcome) =>
      outcome.status === 'rejected'
        ? (outcome.reason as { code: string }).code
        : undefined,
    );
    expect(harness.hasher.verifications).toBeLessThanOrEqual(ALLOWED_FAILURES);
    expect(
      codes.filter((code) => code === IdentityErrorCode.PasswordCurrentInvalid),
    ).toHaveLength(harness.hasher.verifications);
    expect(
      codes.filter((code) => code === IdentityErrorCode.MfaTooManyAttempts),
    ).toHaveLength(concurrent - harness.hasher.verifications);
  });

  it('gives the unit back after a right current password, so only wrong ones count', async () => {
    const harness = new ChangeHarness();
    for (let attempt = 1; attempt < ALLOWED_FAILURES; attempt += 1) {
      await expect(harness.attempt(WRONG)).rejects.toMatchObject({
        code: IdentityErrorCode.PasswordCurrentInvalid,
      });
    }

    await harness.attempt(CURRENT);

    await expect(harness.attempt(WRONG)).rejects.toMatchObject({
      code: IdentityErrorCode.PasswordCurrentInvalid,
    });
    await expect(harness.attempt(WRONG)).rejects.toMatchObject({
      code: IdentityErrorCode.MfaTooManyAttempts,
    });
  });
});
