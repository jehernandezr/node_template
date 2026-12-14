import { UserStatus } from '@contracts/identity';
import {
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.ts';
import { SecretGenerator } from '../../../../shared/security/secret-generator.ts';
import { IdentityEmailTemplate } from '../../../../shared/enums/identity-email-template.enum.ts';
import { InMemoryIdentityMailer } from '../../../alerts/__tests__/utils/index.ts';
import { InMemoryUsersFacade } from '../../../users/__tests__/utils/index.ts';
import { InMemoryPasswordResetRepository } from '../../__tests__/utils/index.ts';
import { PasswordResetTokens } from '../password-reset-tokens.ts';
import { SendPasswordResetUseCase } from '../send-password-reset.use-case.ts';

const ids = new SequentialIdGenerator();

const HOME_TENANT = ids.next().toString();

/** The use case over in-memory users, resets and mailer. */
class SendHarness {
  readonly users = new InMemoryUsersFacade();
  readonly resets = new InMemoryPasswordResetRepository();
  readonly mailer = new InMemoryIdentityMailer();
  readonly send = new SendPasswordResetUseCase(
    this.users,
    new PasswordResetTokens(
      this.resets,
      new SecretGenerator(new FixedRandomSource()),
      new HmacSecretHasher(['test', 'secret', 'key'].join('-')),
      new SequentialIdGenerator(),
      new FixedClock(),
    ),
    this.mailer,
  );

  withUser(email: string, status: UserStatus): this {
    this.users.add({
      id: ids.next().toString(),
      homeTenantId: HOME_TENANT,
      email,
      status,
      displayName: 'Ana',
      locale: 'es',
    });
    return this;
  }
}

describe('SendPasswordReset', () => {
  describe('an email with an active account', () => {
    it('stores one reset and emails its token in the language of the user', async () => {
      const harness = new SendHarness().withUser(
        'ana@example.com',
        UserStatus.Active,
      );

      await harness.send.execute('ana@example.com');

      expect(harness.resets.rows.size).toBe(1);
      expect(harness.mailer.sent).toEqual([
        {
          template: IdentityEmailTemplate.PasswordReset,
          to: 'ana@example.com',
          locale: 'es',
          variables: { token: expect.any(String) },
        },
      ]);
    });
  });

  describe.each([[UserStatus.Suspended], [UserStatus.Deleted]])(
    'an email whose account is %s',
    (status) => {
      it('neither stores a reset nor emails anything', async () => {
        const harness = new SendHarness().withUser('ana@example.com', status);

        await harness.send.execute('ana@example.com');

        expect(harness.resets.rows.size).toBe(0);
        expect(harness.mailer.sent).toEqual([]);
      });
    },
  );

  describe('an email without an account', () => {
    it('neither stores a reset nor emails anything', async () => {
      const harness = new SendHarness();

      await harness.send.execute('nobody@example.com');

      expect(harness.resets.rows.size).toBe(0);
      expect(harness.mailer.sent).toEqual([]);
    });
  });
});
