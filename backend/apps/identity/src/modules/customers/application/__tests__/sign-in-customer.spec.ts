import {
  AuthMethodReference,
  IdentityErrorCode,
  TokenAudience,
} from '@contracts/identity';
import { LockoutRules } from '../../../../shared/constants/lockout.constants.ts';
import { CustomersHarness } from '../../__tests__/utils/index.ts';

const { OPEN, OTHER, SUSPENDED, PASSWORD, CLIENT } = CustomersHarness;
const EMAIL = 'carla@example.com';

const signInAt = (
  harness: CustomersHarness,
  slug: string,
  password = PASSWORD,
) =>
  harness.signIn.execute({
    request: { tenant: slug, email: EMAIL, password },
    client: CLIENT,
  });

describe('SignInCustomer', () => {
  it('opens a customer session at the business of a verified customer', async () => {
    const harness = new CustomersHarness();
    await harness.verifiedCustomer(OPEN.slug, EMAIL);
    const account = await harness.accounts
      .forTenant(OPEN.id)
      .findByEmail(EMAIL);

    const tokens = await signInAt(harness, OPEN.slug);

    expect(tokens).toEqual({
      accessToken: expect.any(String),
      accessExpiresAt: expect.any(String),
      sessionToken: expect.any(String),
    });
    expect(harness.sessions.created).toEqual([
      {
        user: { userId: account?.id, homeTenantId: OPEN.id },
        audience: TokenAudience.Customer,
        authMethods: [AuthMethodReference.Password],
        authTime: harness.clock.now(),
        client: CLIENT,
      },
    ]);
  });

  it('answers a wrong password, an unknown email and an unknown business alike', async () => {
    const harness = new CustomersHarness();
    await harness.verifiedCustomer(OPEN.slug, EMAIL);
    const invalid = { code: IdentityErrorCode.AuthInvalidCredentials };

    await expect(signInAt(harness, OPEN.slug, 'wrong')).rejects.toMatchObject(
      invalid,
    );
    await expect(signInAt(harness, OTHER.slug)).rejects.toMatchObject(invalid);
    await expect(signInAt(harness, 'no-such-shop')).rejects.toMatchObject(
      invalid,
    );
    expect(harness.passwords.unknownUserChecks).toBe(2);
    expect(harness.sessions.created).toEqual([]);
  });

  it('answers a customer of a suspended business like unknown credentials', async () => {
    const harness = new CustomersHarness();

    await expect(signInAt(harness, SUSPENDED.slug)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
  });

  it('tells only the holder of the right password that the email is still unverified', async () => {
    const harness = new CustomersHarness();
    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));

    await expect(signInAt(harness, OPEN.slug, 'wrong')).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
    await expect(signInAt(harness, OPEN.slug)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthEmailNotVerified,
    });
  });

  it('locks the email at that business after repeated failures, even for the right password', async () => {
    const harness = new CustomersHarness();
    await harness.verifiedCustomer(OPEN.slug, EMAIL);
    await harness.verifiedCustomer(OTHER.slug, EMAIL);
    for (
      let attempt = 0;
      attempt < LockoutRules.origin.maxFailures;
      attempt += 1
    ) {
      await signInAt(harness, OPEN.slug, 'wrong').catch(() => undefined);
    }

    await expect(signInAt(harness, OPEN.slug)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
      details: { retryAfterSeconds: expect.any(Number) },
    });
    await expect(signInAt(harness, OTHER.slug)).resolves.toMatchObject({
      accessToken: expect.any(String),
    });
  });
});
