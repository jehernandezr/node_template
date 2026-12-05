import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  MfaFactor,
  MfaRules,
  SecurityAlertType,
  type AuthMethodReference,
} from '@contracts/identity';
import { Clock, TransactionManager } from '@platform/kernel';
import { SecretHasher } from '../../../shared/security/secret-hasher.js';
import { IdentityError } from '../../../shared/errors/identity.error.js';
import type { PendingAuthentication } from '../../../shared/types/pending-authentication.type.js';
import { SecurityAlerts } from '../../alerts/index.js';
import { ChallengeStore } from '../domain/ports/challenge-store.js';
import { MfaFactorRepository } from '../domain/ports/mfa-factor-repository.js';
import { SecretBox } from '../domain/ports/secret-box.js';
import { TotpAlgorithm } from './totp-algorithm.js';
import { MfaMethodCatalog } from './mfa-method-catalog.js';
import { UserFailureCap } from './user-failure-cap.js';

/**
 * Verifies the code of a challenge: five attempts at most per challenge, a single use, and a per-user cap on
 * wrong codes across every challenge, so a stolen session cannot guess a TOTP code by opening challenge
 * after challenge. Returns the method satisfied, to add it to the session `amr`. The per-user cap is
 * `UserFailureCap`, which wrong current passwords also count against; it spends one unit before the code is compared,
 * so concurrent wrong codes never compare more than the cap.
 */
@Injectable()
export class ChallengeVerifier {
  private readonly totp = new TotpAlgorithm();

  constructor(
    private readonly challenges: ChallengeStore,
    private readonly factors: MfaFactorRepository,
    private readonly methods: MfaMethodCatalog,
    private readonly box: SecretBox,
    private readonly hasher: SecretHasher,
    private readonly alerts: SecurityAlerts,
    private readonly failures: UserFailureCap,
    private readonly scopes: ShardScopes,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Verifies the code of a challenge of a pending authentication.
   * @param pending Pending authentication that owns the challenge.
   * @param challengeId Challenge.
   * @param code Code typed by the user.
   * @returns The method reference the challenge satisfied.
   * @throws IdentityError `IDENTITY.MFA.CODE_EXPIRED` if the challenge is unknown, expired or used.
   * @throws IdentityError `IDENTITY.MFA.TOO_MANY_ATTEMPTS`, with `Retry-After` when the user cap applies.
   * @throws IdentityError `IDENTITY.MFA.CODE_INVALID` for a wrong code.
   */
  async verify(
    pending: PendingAuthentication,
    challengeId: string,
    code: string,
  ): Promise<AuthMethodReference> {
    const challenge = await this.challenges.find(challengeId);
    if (challenge === undefined || challenge.pendingId !== pending.id) {
      throw new IdentityError(IdentityErrorCode.MfaCodeExpired);
    }
    if (challenge.expiresAt.getTime() <= this.clock.now().getTime()) {
      throw new IdentityError(IdentityErrorCode.MfaCodeExpired);
    }
    const user = pending.user.userId;
    if (
      (await this.challenges.attempt(challengeId)) >
      MfaRules.maxAttemptsPerChallenge
    ) {
      throw new IdentityError(IdentityErrorCode.MfaTooManyAttempts);
    }
    const codeHash = challenge.codeHash;
    const valid = await this.failures.check(user, () =>
      codeHash !== undefined
        ? Promise.resolve(this.hasher.matches(code, codeHash))
        : this.verifyFactor(pending, challenge.method, code),
    );
    if (!valid) {
      throw new IdentityError(IdentityErrorCode.MfaCodeInvalid);
    }
    await this.failures.clear(user);
    if (!(await this.challenges.consume(challengeId))) {
      throw new IdentityError(IdentityErrorCode.MfaCodeExpired);
    }
    if (challenge.method === MfaFactor.RecoveryCode) {
      await this.alerts.raise({
        type: SecurityAlertType.RecoveryCodeUsed,
        user: pending.user,
      });
    }
    return this.methods.amrOf(challenge.method);
  }

  private verifyFactor(
    pending: PendingAuthentication,
    method: MfaFactor,
    code: string,
  ): Promise<boolean> {
    const user = pending.user;
    return this.scopes.inUserShard(user, () =>
      this.transactions.runInTransaction(async () => {
        if (method === MfaFactor.RecoveryCode) {
          return this.factors.useRecoveryCode(
            user.userId,
            this.hasher.digest(code.trim().toUpperCase()),
            this.clock.now(),
          );
        }
        const factor = await this.factors.findTotp(user.userId);
        if (factor?.confirmedAt === undefined) {
          return false;
        }
        const step = this.totp.match(
          this.box.open(factor.encryptedSecret, user.userId),
          code,
          this.clock.now().getTime(),
        );
        if (step === undefined || step <= factor.lastUsedStep) {
          return false;
        }
        await this.factors.saveTotp({ ...factor, lastUsedStep: step });
        return true;
      }),
    );
  }
}
