import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { Clock, TransactionManager } from '@platform/kernel';
import type {
  AuthMethodReference,
  PendingMfa,
  SignInResponse,
  StepUpResult,
} from '@contracts/identity';
import type { PendingPurpose } from '../../../shared/enums/pending-purpose.enum.js';
import type { PendingAuthentication } from '../../../shared/types/pending-authentication.type.js';
import type { UserRef } from '../../../shared/types/user-ref.type.js';
import { PendingAuthenticationStore } from '../domain/ports/pending-authentication-store.js';
import { StepUpUseCase } from './use-cases/step-up.use-case.js';
import { VerifyMfaUseCase } from './use-cases/verify-mfa.use-case.js';
import { ChallengeStore } from '../domain/ports/challenge-store.js';
import { MfaFactorRepository } from '../domain/ports/mfa-factor-repository.js';
import { SecretBox } from '../domain/ports/secret-box.js';
import type { StartPendingInput } from '../domain/start-pending-input.js';
import { MfaFacade } from './mfa.facade.js';
import { StartPendingMfaUseCase } from './use-cases/start-pending-mfa.use-case.js';
import { UserFailureCap } from './user-failure-cap.js';

/** `MfaFacade` inside the process. */
@Injectable()
export class LocalMfaFacade extends MfaFacade {
  constructor(
    private readonly start: StartPendingMfaUseCase,
    private readonly challenges: ChallengeStore,
    private readonly pendings: PendingAuthenticationStore,
    private readonly verify: VerifyMfaUseCase,
    private readonly stepUp: StepUpUseCase,
    private readonly factors: MfaFactorRepository,
    private readonly scopes: ShardScopes,
    private readonly transactions: TransactionManager,
    private readonly box: SecretBox,
    private readonly failures: UserFailureCap,
    private readonly clock: Clock,
  ) {
    super();
  }

  /** {@inheritDoc MfaFacade.startPending} */
  override startPending(input: StartPendingInput): Promise<PendingMfa> {
    return this.start.execute(input);
  }

  /** {@inheritDoc MfaFacade.denyChallenge} */
  override async denyChallenge(challengeId: string): Promise<void> {
    await this.challenges.consume(challengeId);
  }

  /** {@inheritDoc MfaFacade.pending} */
  override async pending(
    mfaToken: string,
    purpose: PendingPurpose,
  ): Promise<PendingAuthentication | undefined> {
    const found = await this.pendings.find(mfaToken);
    return found?.purpose === purpose ? found : undefined;
  }

  /** {@inheritDoc MfaFacade.completeSignIn} */
  override completeSignIn(
    mfaToken: string,
    methods: readonly AuthMethodReference[],
    devicePublicKey?: string,
  ): Promise<SignInResponse> {
    return this.verify.complete(mfaToken, methods, devicePublicKey);
  }

  /** {@inheritDoc MfaFacade.completeStepUp} */
  override completeStepUp(
    mfaToken: string,
    method: AuthMethodReference,
  ): Promise<StepUpResult> {
    return this.stepUp.complete(mfaToken, method);
  }

  /** {@inheritDoc MfaFacade.checkUnderFailureCap} */
  override checkUnderFailureCap(
    user: UserRef,
    check: () => Promise<boolean>,
  ): Promise<boolean> {
    return this.failures.check(user.userId, check);
  }

  /** {@inheritDoc MfaFacade.forget} */
  override async forget(ref: UserRef): Promise<void> {
    await this.scopes.inUserShard(ref, () => this.factors.forget(ref.userId));
  }

  /** {@inheritDoc MfaFacade.replaceTotp} */
  override async replaceTotp(ref: UserRef, secret: Uint8Array): Promise<void> {
    await this.scopes.inUserShard(ref, () =>
      this.transactions.runInTransaction(async () => {
        await this.factors.forget(ref.userId);
        await this.factors.saveTotp({
          userId: ref.userId,
          encryptedSecret: this.box.seal(Buffer.from(secret), ref.userId),
          confirmedAt: this.clock.now(),
          lastUsedStep: 0,
        });
      }),
    );
  }
}
