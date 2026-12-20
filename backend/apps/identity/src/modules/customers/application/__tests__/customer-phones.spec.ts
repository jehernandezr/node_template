import {
  AuthMethodReference,
  IdentityErrorCode,
  TokenAudience,
} from '@contracts/identity';
import { SmsTemplate } from '@contracts/notifications';
import { CustomersHarness } from '../../__tests__/utils/index.ts';
import { CustomerPhones } from '../customer-phones.ts';

const { OPEN, OTHER, SUSPENDED, CLIENT } = CustomersHarness;
const EMAIL = 'carla@example.com';
const PHONE = '+573001234567';

class PhonesFixture {
  readonly harness = new CustomersHarness();

  async customer(slug = OPEN.slug, email = EMAIL) {
    const customerId = await this.harness.customerId(slug, email);
    const tenantId = slug === OPEN.slug ? OPEN.id : OTHER.id;
    return { customerId, tenantId };
  }

  async verified(slug = OPEN.slug, email = EMAIL, phone = PHONE) {
    const ref = await this.customer(slug, email);
    await this.harness.phones.startVerification(ref, phone);
    await this.harness.phones.confirm(ref, this.harness.codeSentTo(phone));
    return ref;
  }

  async requestCode(slug = OPEN.slug, phone = PHONE) {
    await this.harness.phones.requestSignIn({ tenant: slug, phone });
  }

  signIn(code: string, slug = OPEN.slug, phone = PHONE) {
    return this.harness.phones.signIn({
      request: { tenant: slug, phone, code },
      client: CLIENT,
    });
  }

  wrong(code: string): string {
    return code === '000000' ? '111111' : '000000';
  }
}

describe('phones of customers', () => {
  it('sends a verification code in the language of the customer and stores the phone once it is confirmed', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.customer();

    await fixture.harness.phones.startVerification(ref, PHONE);
    const sms = fixture.harness.sms.lastTo(PHONE);
    const profile = await fixture.harness.phones.confirm(ref, sms?.code ?? '');

    expect(sms).toMatchObject({
      template: SmsTemplate.PhoneVerification,
      locale: 'es-CO',
      code: expect.stringMatching(/^\d{6}$/),
    });
    expect(profile).toMatchObject({
      phone: PHONE,
      phoneVerifiedAt: fixture.harness.clock.now().toISOString(),
    });
  });

  it('refuses a wrong code, and the right one once five attempts are spent', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.customer();
    await fixture.harness.phones.startVerification(ref, PHONE);
    const code = fixture.harness.codeSentTo(PHONE);

    for (let i = 0; i < CustomerPhones.MAX_ATTEMPTS; i += 1) {
      await expect(
        fixture.harness.phones.confirm(ref, fixture.wrong(code)),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerPhoneCodeInvalid,
      });
    }

    await expect(
      fixture.harness.phones.confirm(ref, code),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerPhoneCodeInvalid,
    });
  });

  it('accepts a code once', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.customer();
    await fixture.harness.phones.startVerification(ref, PHONE);
    const code = fixture.harness.codeSentTo(PHONE);
    await fixture.harness.phones.confirm(ref, code);

    await expect(
      fixture.harness.phones.confirm(ref, code),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerPhoneCodeInvalid,
    });
  });

  it('expires a code after ten minutes', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.customer();
    await fixture.harness.phones.startVerification(ref, PHONE);
    const code = fixture.harness.codeSentTo(PHONE);

    fixture.harness.clock.advance(CustomerPhones.CODE_TTL_MS + 1);

    await expect(
      fixture.harness.phones.confirm(ref, code),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerPhoneCodeInvalid,
    });
  });

  it('keeps a phone to one account of the business, and lets another business reuse it', async () => {
    const fixture = new PhonesFixture();
    await fixture.verified();
    const other = await fixture.customer(OPEN.slug, 'other@example.com');
    await fixture.harness.phones.startVerification(other, PHONE);

    await expect(
      fixture.harness.phones.confirm(other, fixture.harness.codeSentTo(PHONE)),
    ).rejects.toMatchObject({ code: IdentityErrorCode.CustomerPhoneTaken });
    await expect(fixture.verified(OTHER.slug, EMAIL, PHONE)).resolves.toEqual(
      expect.objectContaining({ tenantId: OTHER.id }),
    );
  });

  it('sends at most five codes an hour to the same customer', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.customer();

    for (let i = 0; i <= CustomerPhones.MAX_REQUESTS; i += 1) {
      await fixture.harness.phones.startVerification(ref, PHONE);
    }

    expect(fixture.harness.sms.sent()).toHaveLength(
      CustomerPhones.MAX_REQUESTS,
    );
  });

  it('signs a customer in with the code sent to the verified phone, as an SMS session', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.verified();

    await fixture.requestCode();
    const sms = fixture.harness.sms.lastTo(PHONE);
    const tokens = await fixture.signIn(sms?.code ?? '');

    expect(sms?.template).toBe(SmsTemplate.SignInCode);
    expect(tokens.sessionToken).toEqual(expect.any(String));
    expect(fixture.harness.sessions.created.at(-1)).toMatchObject({
      user: { userId: ref.customerId, homeTenantId: OPEN.id },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Sms],
    });
  });

  it.each([
    ['an unverified phone', OPEN.slug, '+573009999999'],
    ['another business', OTHER.slug, PHONE],
    ['a suspended business', SUSPENDED.slug, PHONE],
    ['an unknown business', 'no-such-shop', PHONE],
  ])(
    'sends no sign-in code for %s and answers the same',
    async (_name, slug, phone) => {
      const fixture = new PhonesFixture();
      await fixture.verified();
      const before = fixture.harness.sms.sent().length;

      await expect(fixture.requestCode(slug, phone)).resolves.toBeUndefined();

      expect(fixture.harness.sms.sent()).toHaveLength(before);
    },
  );

  it('refuses a wrong, reused or missing sign-in code as invalid credentials', async () => {
    const fixture = new PhonesFixture();
    await fixture.verified();
    await expect(fixture.signIn('123456')).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
    await fixture.requestCode();
    const code = fixture.harness.codeSentTo(PHONE);

    await expect(fixture.signIn(fixture.wrong(code))).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
    await fixture.signIn(code);
    await expect(fixture.signIn(code)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
  });

  it('does not sign in with a code from before the phone moved to another number', async () => {
    const fixture = new PhonesFixture();
    const ref = await fixture.verified();
    await fixture.requestCode();
    const code = fixture.harness.codeSentTo(PHONE);
    const next = '+573005550000';
    await fixture.harness.phones.startVerification(ref, next);
    await fixture.harness.phones.confirm(ref, fixture.harness.codeSentTo(next));

    await expect(fixture.signIn(code)).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
  });
});
