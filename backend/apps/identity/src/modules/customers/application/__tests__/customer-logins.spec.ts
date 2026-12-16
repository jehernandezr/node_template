import {
  AuthMethodReference,
  IdentityErrorCode,
  RevocationReason,
  TokenAudience,
} from '@contracts/identity';
import { TestActors } from '@platform/auth/test-utils';
import { DurationMs } from '@platform/kernel';
import { LockoutRules } from '../../../../shared/constants/lockout.constants.ts';
import { CustomersHarness } from '../../__tests__/utils/index.ts';

const { OPEN, OTHER, CLOSED, PASSWORD, CLIENT } = CustomersHarness;
const EMAIL = 'carla@example.com';
const OTHER_PASSWORD = ['other', 'shop', 'phrase'].join('-');
const NEW_PASSWORD = ['brand', 'new', 'phrase'].join('-');

/** Carla has accounts at both open businesses, each with its own password. */
class LoginFixture {
  readonly harness = new CustomersHarness();
  openId = '';
  otherId = '';

  async withTwoAccounts(): Promise<this> {
    this.openId = await this.harness.customerId(OPEN.slug, EMAIL);
    this.otherId = await this.harness.customerId(
      OTHER.slug,
      EMAIL,
      OTHER_PASSWORD,
    );
    return this;
  }

  async joined(): Promise<this> {
    await this.withTwoAccounts();
    await this.linkOther(OTHER_PASSWORD);
    return this;
  }

  get atOpen() {
    return { customerId: this.openId, tenantId: OPEN.id };
  }

  linkOther(password: string, tenant = OTHER.slug) {
    return this.harness.link.execute({
      customer: this.atOpen,
      request: { tenant, password },
      client: CLIENT,
    });
  }

  signInAt(slug: string, password: string) {
    return this.harness.signIn.execute({
      request: { tenant: slug, email: EMAIL, password },
      client: CLIENT,
    });
  }
}

describe('CustomerLogins', () => {
  it('joins the account at another business, which takes the session account password', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();

    const links = await fixture.linkOther(OTHER_PASSWORD);

    expect(links.items).toEqual([
      expect.objectContaining({
        tenantId: OPEN.id,
        tenantSlug: OPEN.slug,
        customerId: fixture.openId,
        current: true,
      }),
      expect.objectContaining({
        tenantId: OTHER.id,
        tenantSlug: OTHER.slug,
        customerId: fixture.otherId,
        current: false,
      }),
    ]);
    await expect(fixture.signInAt(OTHER.slug, PASSWORD)).resolves.toBeDefined();
    await expect(
      fixture.signInAt(OTHER.slug, OTHER_PASSWORD),
    ).rejects.toMatchObject({ code: IdentityErrorCode.AuthInvalidCredentials });
    expect(fixture.harness.sessions.revokedForUser).toEqual([
      {
        ref: { userId: fixture.otherId, homeTenantId: OTHER.id },
        reason: RevocationReason.PasswordChanged,
      },
    ]);
  });

  it('lists nothing while the account stands alone', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();

    await expect(fixture.harness.logins.list(fixture.atOpen)).resolves.toEqual({
      items: [],
    });
  });

  it('answers a wrong password, an unknown business and one without the email alike, and locks', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();
    const invalid = { code: IdentityErrorCode.AuthInvalidCredentials };

    await expect(fixture.linkOther('wrong')).rejects.toMatchObject(invalid);
    await expect(
      fixture.linkOther(OTHER_PASSWORD, 'no-such-shop'),
    ).rejects.toMatchObject(invalid);
    await expect(
      fixture.linkOther(OTHER_PASSWORD, CLOSED.slug),
    ).rejects.toMatchObject(invalid);
    for (
      let attempt = 1;
      attempt < LockoutRules.origin.maxFailures;
      attempt += 1
    ) {
      await fixture.linkOther('wrong').catch(() => undefined);
    }
    await expect(fixture.linkOther(OTHER_PASSWORD)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
      details: { retryAfterSeconds: expect.any(Number) },
    });
  });

  it('refuses the business of the session itself', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();

    await expect(fixture.linkOther(PASSWORD, OPEN.slug)).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerLoginSameBusiness,
    });
  });

  it('keeps a repeated link idempotent and copies the password again', async () => {
    const fixture = await new LoginFixture().joined();

    const links = await fixture.linkOther(PASSWORD);

    expect(links.items).toHaveLength(2);
  });

  it('opens a session at another business of the login with the current sign-in', async () => {
    const fixture = await new LoginFixture().joined();
    const signedInAt = fixture.harness.clock.now();
    const actor = {
      ...TestActors.customer(OPEN.id, fixture.openId),
      authTime: signedInAt.getTime() / DurationMs.Second,
    };

    const tokens = await fixture.harness.logins.switchTo(
      actor,
      OTHER.id,
      CLIENT,
    );

    expect(tokens.accessToken).toEqual(expect.any(String));
    expect(fixture.harness.sessions.created.at(-1)).toEqual({
      user: { userId: fixture.otherId, homeTenantId: OTHER.id },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Password],
      authTime: signedInAt,
      client: CLIENT,
    });
  });

  it('refuses to switch to a business outside the login or to the same one', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();
    const actor = TestActors.customer(OPEN.id, fixture.openId);

    await expect(
      fixture.harness.logins.switchTo(actor, OTHER.id, CLIENT),
    ).rejects.toMatchObject({ code: IdentityErrorCode.CustomerLoginNotLinked });
    await expect(
      fixture.harness.logins.switchTo(actor, OPEN.id, CLIENT),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerLoginSameBusiness,
    });
  });

  it('dissolves the login when an account leaves and one is left', async () => {
    const fixture = await new LoginFixture().joined();

    const links = await fixture.harness.logins.unlink(fixture.atOpen, OTHER.id);

    expect(links).toEqual({ items: [] });
    await expect(
      fixture.harness.logins.unlink(fixture.atOpen, OTHER.id),
    ).rejects.toMatchObject({ code: IdentityErrorCode.CustomerLoginNotLinked });
    await expect(fixture.signInAt(OTHER.slug, PASSWORD)).resolves.toBeDefined();
  });

  it('refuses an account that already belongs to another login', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();
    await fixture.harness.directory.join({
      newLoginId: fixture.harness.ids.next().toString(),
      holder: { customerId: fixture.otherId, tenantId: OTHER.id },
      joiner: { customerId: 'someone-else', tenantId: CLOSED.id },
      at: fixture.harness.clock.now(),
      maxAccounts: 5,
    });

    await expect(fixture.linkOther(OTHER_PASSWORD)).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerLoginAlreadyJoined,
    });
  });
});

describe('ChangeCustomerPassword', () => {
  it('writes the new password on every account of the login and keeps the current session', async () => {
    const fixture = await new LoginFixture().joined();
    const actor = TestActors.customer(OPEN.id, fixture.openId);
    fixture.harness.sessions.revokedForUser.length = 0;

    await fixture.harness.changePassword.execute({
      actor,
      request: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      client: CLIENT,
    });

    await expect(
      fixture.signInAt(OPEN.slug, NEW_PASSWORD),
    ).resolves.toBeDefined();
    await expect(
      fixture.signInAt(OTHER.slug, NEW_PASSWORD),
    ).resolves.toBeDefined();
    expect(fixture.harness.sessions.revokedForUser).toEqual([
      {
        ref: { userId: fixture.otherId, homeTenantId: OTHER.id },
        reason: RevocationReason.PasswordChanged,
      },
      {
        ref: { userId: fixture.openId, homeTenantId: OPEN.id },
        reason: RevocationReason.PasswordChanged,
        except: actor.sessionId,
      },
    ]);
  });

  it('changes only the own account while it stands alone', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();

    await fixture.harness.changePassword.execute({
      actor: TestActors.customer(OPEN.id, fixture.openId),
      request: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      client: CLIENT,
    });

    await expect(
      fixture.signInAt(OTHER.slug, OTHER_PASSWORD),
    ).resolves.toBeDefined();
  });

  it('refuses a wrong current password and counts it against the lockout', async () => {
    const fixture = await new LoginFixture().withTwoAccounts();
    const change = () =>
      fixture.harness.changePassword.execute({
        actor: TestActors.customer(OPEN.id, fixture.openId),
        request: { currentPassword: 'wrong', newPassword: NEW_PASSWORD },
        client: CLIENT,
      });

    await expect(change()).rejects.toMatchObject({
      code: IdentityErrorCode.PasswordCurrentInvalid,
    });
    for (
      let attempt = 1;
      attempt < LockoutRules.origin.maxFailures;
      attempt += 1
    ) {
      await change().catch(() => undefined);
    }
    await expect(fixture.signInAt(OPEN.slug, PASSWORD)).rejects.toMatchObject({
      details: { retryAfterSeconds: expect.any(Number) },
    });
  });
});
