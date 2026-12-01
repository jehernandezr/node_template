import { IdentityErrorCode } from '@contracts/identity';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { IdentityEmailTemplate } from '../shared/enums/identity-email-template.enum.js';
import { IdentityJourney, IdentityTestApp } from './utils/index.js';

const runtime = new ContainerRuntime(process.env);

const NEW_PASSWORD = ['Another', 'changed', 'phrase', 'for', '2026'].join('-');
const WRONG_PASSWORD = ['Not', 'the', 'current', 'phrase'].join('-');
const ALLOWED_FAILURES = 10;

runtime.describeIfAvailable('identity throttles on secrets and emails', () => {
  jest.setTimeout(180_000);

  const app = new IdentityTestApp();

  beforeAll(async () => {
    await app.start();
  });

  afterAll(async () => {
    await app.stop();
  });

  it('refuses the eleventh wrong current password in fifteen minutes, even when it is right', async () => {
    const journey = new IdentityJourney(app, 'tess.password@example.com');
    await journey.register();
    const session = await journey.signInWithEmailCode();
    const change = (currentPassword: string) =>
      journey.bearer(session.accessToken).post('/v1/me/password', {
        body: { currentPassword, newPassword: NEW_PASSWORD },
      });

    const wrong = [];
    for (let attempt = 0; attempt < ALLOWED_FAILURES; attempt += 1) {
      wrong.push((await change(WRONG_PASSWORD)).body);
    }
    const eleventh = await change(IdentityJourney.PASSWORD);

    expect(wrong).toEqual(
      Array(ALLOWED_FAILURES).fill(
        expect.objectContaining({
          code: IdentityErrorCode.PasswordCurrentInvalid,
        }),
      ),
    );
    expect(eleventh.status).toBe(429);
    expect(eleventh.body).toMatchObject({
      code: IdentityErrorCode.MfaTooManyAttempts,
    });
    expect(eleventh.headers.get('retry-after')).toEqual(expect.any(String));
    IdentityJourney.expectStatus(await journey.signIn(), 200);
  });

  it('compares at most ten of many concurrent wrong current passwords through the shared limiter', async () => {
    const journey = new IdentityJourney(app, 'vera.burst@example.com');
    await journey.register();
    const session = await journey.signInWithEmailCode();
    const concurrent = 2 * ALLOWED_FAILURES;

    const answers = await Promise.all(
      Array.from({ length: concurrent }, () =>
        journey.bearer(session.accessToken).post('/v1/me/password', {
          body: {
            currentPassword: WRONG_PASSWORD,
            newPassword: NEW_PASSWORD,
          },
        }),
      ),
    );

    const codes = answers.map(
      (answer) => (answer.body as { code: string }).code,
    );
    expect(
      codes.filter((code) => code === IdentityErrorCode.PasswordCurrentInvalid),
    ).toHaveLength(ALLOWED_FAILURES);
    expect(
      codes.filter((code) => code === IdentityErrorCode.MfaTooManyAttempts),
    ).toHaveLength(concurrent - ALLOWED_FAILURES);
  });

  it('sends one recovery email when a recovery is started twice and answers both with the same wait', async () => {
    const journey = new IdentityJourney(app, 'ugo.recovery@example.com');
    await journey.register();
    const start = async () => {
      const signIn = await journey.signIn();
      const mfaToken = (signIn.body as { mfa: { mfaToken: string } }).mfa
        .mfaToken;
      return journey
        .native()
        .post('/v1/auth/mfa/recoveries', { body: { mfaToken } });
    };

    const first = await start();
    const second = await start();

    IdentityJourney.expectStatus(first, 202);
    IdentityJourney.expectStatus(second, 202);
    expect(second.body).toEqual(first.body);
    expect(
      app
        .mailer()
        .sent()
        .filter(
          (email) =>
            email.to === journey.email &&
            email.template === IdentityEmailTemplate.MfaRecoveryLink,
        ),
    ).toHaveLength(1);
  });
});
