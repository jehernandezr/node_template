import {
  AuthMethodReference,
  IdentityErrorCode,
  SecurityAlertType,
} from '@contracts/identity';
import { IdentityDefaults } from '../../../../../shared/constants/identity-defaults.constants.js';
import { IdentityEmailTemplate } from '../../../../../shared/enums/identity-email-template.enum.js';
import { MfaHarness } from '../../../__tests__/utils/index.js';
import { MfaRecoveryStatus } from '../../../domain/mfa-recovery.js';

const USER = MfaHarness.USER;

const recoveryLinks = (harness: MfaHarness) =>
  harness.mailer.sent.filter(
    (email) => email.template === IdentityEmailTemplate.MfaRecoveryLink,
  );

describe('MfaRecoveryUseCase', () => {
  describe('start', () => {
    it('emails one link and raises one alert when the user asks twice, and answers the same wait', async () => {
      const harness = new MfaHarness();
      const first = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );
      harness.clock.advance(60_000);

      const second = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );

      expect(second).toEqual(first);
      expect(recoveryLinks(harness)).toHaveLength(1);
      expect(harness.alerts.raised).toEqual([
        { type: SecurityAlertType.MfaRecoveryStarted, user: USER },
      ]);
      expect(harness.factors.recoveriesOf(USER.userId)).toHaveLength(1);
    });

    it('sends one link when two starts race and both answer the wait of the one stored', async () => {
      const harness = new MfaHarness();
      const tokens = [
        await harness.pendingSignIn([AuthMethodReference.Password]),
        await harness.pendingSignIn([AuthMethodReference.Password]),
      ];

      const answers = await Promise.all(
        tokens.map((token) => harness.recovery.start(token)),
      );

      expect(answers[1]).toEqual(answers[0]);
      expect(recoveryLinks(harness)).toHaveLength(1);
      expect(harness.factors.recoveriesOf(USER.userId)).toHaveLength(1);
    });

    it('discards a recovery whose link could not be emailed, so the next start sends one link', async () => {
      const harness = new MfaHarness();
      const unavailable = new Error('notifications unavailable');
      harness.mailer.failNext(unavailable);

      await expect(
        harness.recovery.start(
          await harness.pendingSignIn([AuthMethodReference.Password]),
        ),
      ).rejects.toBe(unavailable);
      const retried = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );

      const fresh = new MfaHarness();
      const unfailed = await fresh.recovery.start(
        await fresh.pendingSignIn([AuthMethodReference.Password]),
      );

      expect(retried).toEqual(unfailed);
      expect(recoveryLinks(harness)).toHaveLength(1);
      expect(recoveryLinks(harness)[0]?.variables['availableAt']).toBe(
        retried.availableAt,
      );
      expect(harness.alerts.raised).toEqual([
        { type: SecurityAlertType.MfaRecoveryStarted, user: USER },
      ]);
      expect(harness.factors.recoveriesOf(USER.userId)).toHaveLength(1);
    });

    it('expires a pending recovery past its confirmation window and starts a new one with its own email', async () => {
      const harness = new MfaHarness();
      const first = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );
      harness.clock.set(
        new Date(
          new Date(first.availableAt).getTime() +
            IdentityDefaults.mfaRecoveryConfirmWindowMs +
            1,
        ),
      );

      const second = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );

      expect(second.availableAt).not.toBe(first.availableAt);
      expect(recoveryLinks(harness)).toHaveLength(2);
      expect(
        harness.factors
          .recoveriesOf(USER.userId)
          .map((recovery) => recovery.status)
          .sort(),
      ).toEqual([MfaRecoveryStatus.Expired, MfaRecoveryStatus.Pending]);
    });
  });

  describe('confirm', () => {
    it('never completes a recovery whose sign-in another request spends while it confirms', async () => {
      const harness = new MfaHarness();
      const { availableAt } = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );
      const token = String(recoveryLinks(harness)[0]?.variables['token']);
      harness.clock.set(new Date(availableAt));
      const mfaToken = await harness.pendingSignIn([
        AuthMethodReference.Password,
      ]);
      harness.factors.beforeRecoveryUpdate = () =>
        harness.spendPending(mfaToken);

      const outcome = await harness.recovery.confirm({ mfaToken, token }).then(
        () => 'session',
        (error: { code: string }) => error.code,
      );
      const statuses = harness.factors
        .recoveriesOf(USER.userId)
        .map((recovery) => recovery.status);

      expect([outcome, statuses]).toEqual([
        'session',
        [MfaRecoveryStatus.Completed],
      ]);
    });

    it('keeps the recovery pending when its update fails after the sign-in was spent, so a new sign-in confirms it', async () => {
      const harness = new MfaHarness();
      const { availableAt } = await harness.recovery.start(
        await harness.pendingSignIn([AuthMethodReference.Password]),
      );
      const token = String(recoveryLinks(harness)[0]?.variables['token']);
      harness.clock.set(new Date(availableAt));
      const spent = await harness.pendingSignIn([AuthMethodReference.Password]);
      harness.factors.beforeRecoveryUpdate = () =>
        Promise.reject(new Error('version conflict'));

      await expect(
        harness.recovery.confirm({ mfaToken: spent, token }),
      ).rejects.toThrow('version conflict');
      const pendingAfterFailure = harness.factors
        .recoveriesOf(USER.userId)
        .map((recovery) => recovery.status);
      harness.factors.beforeRecoveryUpdate = () => Promise.resolve();
      const again = await harness.recovery
        .confirm({ mfaToken: spent, token })
        .then(
          () => 'session',
          (error: { code: string }) => error.code,
        );
      const fresh = await harness.pendingSignIn([AuthMethodReference.Password]);
      await harness.recovery.confirm({ mfaToken: fresh, token });

      expect([pendingAfterFailure, again]).toEqual([
        [MfaRecoveryStatus.Pending],
        IdentityErrorCode.MfaTokenInvalid,
      ]);
      expect(
        harness.factors
          .recoveriesOf(USER.userId)
          .map((recovery) => recovery.status),
      ).toEqual([MfaRecoveryStatus.Completed]);
    });
  });
});
