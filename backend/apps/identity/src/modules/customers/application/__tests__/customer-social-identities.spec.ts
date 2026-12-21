import {
  AuthMethodReference,
  CustomerStatus,
  IdentityErrorCode,
  SocialProvider,
  TokenAudience,
  type CustomerSocialSignInRequest,
} from '@contracts/identity';
import { TestActors } from '@platform/auth/test-utils';
import { CustomersHarness } from '../../__tests__/utils/index.ts';
import type { VerifiedSocialIdentity } from '../../domain/verified-social-identity.ts';

const { OPEN, CLOSED, SUSPENDED, CLIENT } = CustomersHarness;
const EMAIL = 'carla@example.com';
const NONCE = 'n'.repeat(32);

class SocialFixture {
  readonly harness = new CustomersHarness();

  identity(
    overrides: Partial<VerifiedSocialIdentity> = {},
  ): VerifiedSocialIdentity {
    return {
      provider: SocialProvider.Google,
      subject: 'google-sub-1',
      email: 'Carla@Example.com',
      emailVerified: true,
      name: 'Carla G',
      ...overrides,
    };
  }

  request(
    identity: VerifiedSocialIdentity = this.identity(),
    slug = OPEN.slug,
  ): CustomerSocialSignInRequest {
    return {
      tenant: slug,
      provider: identity.provider,
      idToken: this.harness.socialTokens.issue(identity),
      nonce: NONCE,
      locale: 'es-CO',
    };
  }

  signIn(identity?: VerifiedSocialIdentity, slug?: string) {
    return this.harness.social.signIn({
      request: this.request(identity, slug),
      client: CLIENT,
    });
  }

  lastSession() {
    return this.harness.sessions.created.at(-1);
  }

  async account(email = EMAIL) {
    return (
      await this.harness.accounts.forTenant(OPEN.id).findByEmail(email)
    )?.snapshot();
  }
}

describe('social sign-in of customers', () => {
  it('opens a new active account without a password for a verified provider email, as a social session', async () => {
    const fixture = new SocialFixture();

    const tokens = await fixture.signIn();

    expect(tokens.sessionToken).toEqual(expect.any(String));
    expect(await fixture.account()).toMatchObject({
      email: EMAIL,
      displayName: 'Carla G',
      locale: 'es-CO',
      status: CustomerStatus.Active,
      passwordHash: null,
      emailVerifiedAt: fixture.harness.clock.now(),
    });
    expect(fixture.lastSession()).toMatchObject({
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Social],
    });
  });

  it('signs the linked account in again with the same provider account', async () => {
    const fixture = new SocialFixture();
    await fixture.signIn();
    const first = fixture.lastSession()?.user.userId;

    await fixture.signIn(fixture.identity({ email: 'changed@example.com' }));

    expect(fixture.lastSession()?.user.userId).toBe(first);
  });

  it('joins the active account that has the email and keeps its password', async () => {
    const fixture = new SocialFixture();
    const customerId = await fixture.harness.customerId(OPEN.slug, EMAIL);

    await fixture.signIn();

    expect(fixture.lastSession()?.user.userId).toBe(customerId);
    expect((await fixture.account())?.passwordHash).not.toBeNull();
  });

  it('activates an account waiting for its email and drops the password nobody proved', async () => {
    const fixture = new SocialFixture();
    await fixture.harness.signUp.execute(
      CustomersHarness.request(OPEN.slug, EMAIL),
    );

    await fixture.signIn();

    expect(await fixture.account()).toMatchObject({
      status: CustomerStatus.Active,
      passwordHash: null,
    });
  });

  it('claims the guests that bought with the email', async () => {
    const fixture = new SocialFixture();
    await fixture.harness.guests.start({
      request: {
        tenant: OPEN.slug,
        email: EMAIL,
        displayName: 'Carla',
        locale: 'es-CO',
      },
      client: CLIENT,
    });

    await fixture.signIn();

    expect(fixture.harness.bus.published).toHaveLength(1);
  });

  it('refuses a first sign-in without an email the provider verified', async () => {
    const fixture = new SocialFixture();
    const withoutEmail: VerifiedSocialIdentity = {
      provider: SocialProvider.Google,
      subject: 'google-sub-1',
      emailVerified: true,
    };

    for (const identity of [
      fixture.identity({ emailVerified: false }),
      withoutEmail,
    ]) {
      await expect(fixture.signIn(identity)).rejects.toMatchObject({
        code: IdentityErrorCode.AuthInvalidCredentials,
      });
    }
  });

  it('refuses a new account at a business without sign-ups, and any sign-in at a suspended or unknown one', async () => {
    const fixture = new SocialFixture();

    await expect(fixture.signIn(undefined, CLOSED.slug)).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerSignUpClosed,
    });
    for (const slug of [SUSPENDED.slug, 'no-such-shop']) {
      await expect(fixture.signIn(undefined, slug)).rejects.toMatchObject({
        code: IdentityErrorCode.AuthInvalidCredentials,
      });
    }
  });

  it('refuses a token the verifier does not accept', async () => {
    const fixture = new SocialFixture();

    await expect(
      fixture.harness.social.signIn({
        request: { ...fixture.request(), idToken: 'forged' },
        client: CLIENT,
      }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.AuthInvalidCredentials });
  });
});

describe('provider accounts of a customer', () => {
  const linkRequest = (
    fixture: SocialFixture,
    identity: VerifiedSocialIdentity,
  ) => ({
    provider: identity.provider,
    idToken: fixture.harness.socialTokens.issue(identity),
    nonce: NONCE,
  });

  it('links, lists and replaces a provider account of the signed-in customer', async () => {
    const fixture = new SocialFixture();
    const customerId = await fixture.harness.customerId(OPEN.slug, EMAIL);
    const ref = { customerId, tenantId: OPEN.id };

    await fixture.harness.social.link(
      ref,
      linkRequest(
        fixture,
        fixture.identity({ provider: SocialProvider.Apple }),
      ),
    );
    const replaced = await fixture.harness.social.link(
      ref,
      linkRequest(
        fixture,
        fixture.identity({
          provider: SocialProvider.Apple,
          subject: 'apple-2',
        }),
      ),
    );

    expect(replaced.items).toEqual([
      {
        provider: SocialProvider.Apple,
        email: EMAIL,
        linkedAt: fixture.harness.clock.now().toISOString(),
      },
    ]);
    expect(
      (
        await fixture.harness.socialLinks.forTenant(OPEN.id).listOf(customerId)
      )[0]?.subject,
    ).toBe('apple-2');
  });

  it('refuses a provider account that signs in to another account of the business', async () => {
    const fixture = new SocialFixture();
    await fixture.signIn();
    const other = await fixture.harness.customerId(
      OPEN.slug,
      'other@example.com',
    );

    await expect(
      fixture.harness.social.link(
        { customerId: other, tenantId: OPEN.id },
        linkRequest(fixture, fixture.identity()),
      ),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerSocialIdentityTaken,
    });
  });

  it('keeps the last way to sign in, and removes a provider when a password remains', async () => {
    const fixture = new SocialFixture();
    await fixture.signIn();
    const socialOnly = {
      customerId: fixture.lastSession()?.user.userId ?? '',
      tenantId: OPEN.id,
    };
    const withPassword = {
      customerId: await fixture.harness.customerId(
        OPEN.slug,
        'pat@example.com',
      ),
      tenantId: OPEN.id,
    };
    await fixture.harness.social.link(
      withPassword,
      linkRequest(
        fixture,
        fixture.identity({ subject: 'google-2', email: 'pat@example.com' }),
      ),
    );

    await expect(
      fixture.harness.social.unlink(socialOnly, SocialProvider.Google),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerLastSignInMethod,
    });
    await expect(
      fixture.harness.social.unlink(withPassword, SocialProvider.Google),
    ).resolves.toEqual({ items: [] });
  });
});

describe('first password of a social account', () => {
  const signedInNow = (
    fixture: SocialFixture,
    method: AuthMethodReference,
  ) => ({
    ...TestActors.customer(OPEN.id, fixture.lastSession()?.user.userId ?? ''),
    authMethods: [method],
    authTime: fixture.harness.clock.now().getTime() / 1000,
  });

  it('sets the first password right after a provider sign-in, and signs in with it', async () => {
    const fixture = new SocialFixture();
    await fixture.signIn();

    await fixture.harness.changePassword.setFirst(
      signedInNow(fixture, AuthMethodReference.Social),
      'a-new-strong-password',
    );

    expect((await fixture.account())?.passwordHash).not.toBeNull();
    await expect(
      fixture.harness.signIn.execute({
        request: {
          tenant: OPEN.slug,
          email: EMAIL,
          password: 'a-new-strong-password',
        },
        client: CLIENT,
      }),
    ).resolves.toMatchObject({ sessionToken: expect.any(String) });
  });

  it('refuses a session that did not just sign in with a provider or an SMS code', async () => {
    const fixture = new SocialFixture();
    await fixture.signIn();
    const fresh = signedInNow(fixture, AuthMethodReference.Social);

    for (const actor of [
      { ...fresh, authTime: fresh.authTime - 11 * 60 },
      { ...fresh, authMethods: [AuthMethodReference.Password] },
    ]) {
      await expect(
        fixture.harness.changePassword.setFirst(actor, 'a-new-strong-password'),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerRecentSignInRequired,
      });
    }
    expect((await fixture.account())?.passwordHash).toBeNull();
  });

  it('refuses an account that already has a password', async () => {
    const fixture = new SocialFixture();
    const customerId = await fixture.harness.customerId(
      OPEN.slug,
      'pat@example.com',
    );

    await expect(
      fixture.harness.changePassword.setFirst(
        {
          ...TestActors.customer(OPEN.id, customerId),
          authMethods: [AuthMethodReference.Sms],
          authTime: fixture.harness.clock.now().getTime() / 1000,
        },
        'a-new-strong-password',
      ),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerPasswordAlreadySet,
    });
  });
});
