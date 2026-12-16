import { CustomerStatus, IdentityErrorCode } from '@contracts/identity';
import { IdentityEmailTemplate } from '../../../../shared/enums/identity-email-template.enum.ts';
import { CustomersHarness } from '../../__tests__/utils/index.ts';

const { OPEN, OTHER, CLOSED, SUSPENDED } = CustomersHarness;
const EMAIL = 'carla@example.com';

describe('customer sign-up and email verification', () => {
  it('creates a pending account at the business and emails the verification token', async () => {
    const harness = new CustomersHarness();

    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));

    const account = await harness.accounts
      .forTenant(OPEN.id)
      .findByEmail(EMAIL);
    expect(account?.snapshot()).toMatchObject({
      tenantId: OPEN.id,
      email: EMAIL,
      status: CustomerStatus.PendingVerification,
      passwordHash: `plain:${CustomersHarness.PASSWORD}`,
    });
    expect(harness.tokenSentTo(EMAIL)).toEqual(expect.any(String));
  });

  it('stores the email normalized, so a differently written address is the same customer', async () => {
    const harness = new CustomersHarness();

    await harness.signUp.execute(
      CustomersHarness.request(OPEN.slug, '  Carla@Example.COM '),
    );

    await expect(
      harness.accounts.forTenant(OPEN.id).findByEmail(EMAIL),
    ).resolves.not.toBeNull();
  });

  it('answers a second sign-up with the same email the same way and emails "already registered" instead', async () => {
    const harness = new CustomersHarness();
    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));

    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));

    expect(
      harness.mailer.lastTo(
        EMAIL,
        IdentityEmailTemplate.EmailAlreadyRegistered,
      ),
    ).not.toBeNull();
    await expect(
      harness.accounts.forTenant(OPEN.id).page(null, 10),
    ).resolves.toHaveLength(1);
  });

  it('lets the same email hold a separate account at another business', async () => {
    const harness = new CustomersHarness();

    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));
    await harness.signUp.execute(CustomersHarness.request(OTHER.slug, EMAIL));

    const atOpen = await harness.accounts.forTenant(OPEN.id).findByEmail(EMAIL);
    const atOther = await harness.accounts
      .forTenant(OTHER.id)
      .findByEmail(EMAIL);
    expect(atOpen?.id).not.toBe(atOther?.id);
  });

  it.each([
    ['a business with sign-up closed', CLOSED.slug],
    ['a suspended business', SUSPENDED.slug],
    ['an unknown business', 'no-such-shop'],
  ])('refuses %s', async (_case, slug) => {
    const harness = new CustomersHarness();

    await expect(
      harness.signUp.execute(CustomersHarness.request(slug, EMAIL)),
    ).rejects.toMatchObject({ code: IdentityErrorCode.CustomerSignUpClosed });
    expect(harness.mailer.sent()).toEqual([]);
  });

  it('checks the password policy before creating anything', async () => {
    const harness = new CustomersHarness();
    harness.passwords.rejected.add(CustomersHarness.PASSWORD);

    await expect(
      harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL)),
    ).rejects.toThrow('Password rejected');
    await expect(
      harness.accounts.forTenant(OPEN.id).findByEmail(EMAIL),
    ).resolves.toBeNull();
  });

  it('activates the account with the emailed token, which works only once', async () => {
    const harness = new CustomersHarness();
    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));
    const token = harness.tokenSentTo(EMAIL);

    await harness.confirm.execute(token);

    const account = await harness.accounts
      .forTenant(OPEN.id)
      .findByEmail(EMAIL);
    expect(account?.isActive()).toBe(true);
    expect(account?.snapshot().emailVerifiedAt).toEqual(harness.clock.now());
    await expect(harness.confirm.execute(token)).rejects.toMatchObject({
      code: IdentityErrorCode.UserEmailVerificationInvalid,
    });
  });

  it('refuses an unknown token', async () => {
    const harness = new CustomersHarness();

    await expect(harness.confirm.execute('not-a-token')).rejects.toMatchObject({
      code: IdentityErrorCode.UserEmailVerificationInvalid,
    });
  });
});
