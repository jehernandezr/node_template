import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryRateLimiter, StrictRateLimiter } from '@platform/rate-limit';
import type { UserRef } from '../../../../shared/types/user-ref.type.js';
import {
  MfaFactor,
  SignInStatus,
  type AuthMethodReference,
  type PendingMfa,
  type SignInResponse,
  type StepUpResult,
} from '@contracts/identity';
import type { PendingPurpose } from '../../../../shared/enums/pending-purpose.enum.js';
import type { PendingAuthentication } from '../../../../shared/types/pending-authentication.type.js';
import { MfaFacade } from '../../application/mfa.facade.js';
import { UserFailureCap } from '../../application/user-failure-cap.js';
import type { StartPendingInput } from '../../domain/start-pending-input.js';

/** Pending authentications in memory. The `mfaToken`s are `mfa-1`, `mfa-2`, ... */
export class InMemoryMfaFacade extends MfaFacade {
  /** Methods offered in each challenge. */
  methods: MfaFactor[] = [MfaFactor.EmailOtp];
  readonly started: StartPendingInput[] = [];
  readonly denied: string[] = [];
  private counter = 0;

  override async startPending(input: StartPendingInput): Promise<PendingMfa> {
    this.started.push(input);
    this.counter += 1;
    return { mfaToken: `mfa-${this.counter}`, methods: [...this.methods] };
  }

  override async denyChallenge(challengeId: string): Promise<void> {
    this.denied.push(challengeId);
  }

  /** Pending authentications by `mfaToken` that `pending` returns. */
  readonly pendings = new Map<string, PendingAuthentication>();
  readonly completed: Array<{
    mfaToken: string;
    methods: readonly AuthMethodReference[];
  }> = [];

  override async pending(
    mfaToken: string,
    purpose: PendingPurpose,
  ): Promise<PendingAuthentication | undefined> {
    const found = this.pendings.get(mfaToken);
    return found?.purpose === purpose ? found : undefined;
  }

  override async completeSignIn(
    mfaToken: string,
    methods: readonly AuthMethodReference[],
  ): Promise<SignInResponse> {
    this.completed.push({ mfaToken, methods });
    return { status: SignInStatus.Authenticated };
  }

  override async completeStepUp(
    mfaToken: string,
    method: AuthMethodReference,
  ): Promise<StepUpResult> {
    this.completed.push({ mfaToken, methods: [method] });
    return {
      tokens: {
        accessToken: `access-${mfaToken}`,
        accessExpiresAt: new Date(0).toISOString(),
      },
      mfaVerifiedAt: new Date(0).toISOString(),
    };
  }

  /** The real cap over an in-memory limiter, so a caller sees the same refusal as in production. */
  readonly failures = new UserFailureCap(
    new StrictRateLimiter(new InMemoryRateLimiter({ clock: new FixedClock() })),
  );

  override async checkUnderFailureCap(
    user: UserRef,
    check: () => Promise<boolean>,
  ): Promise<boolean> {
    await this.failures.assertOpen(user.userId);
    const matched = await check();
    if (!matched) {
      await this.failures.countFailure(user.userId);
    }
    return matched;
  }

  readonly forgotten: UserRef[] = [];

  override async forget(ref: UserRef): Promise<void> {
    this.forgotten.push(ref);
  }

  /** TOTP secrets set with `replaceTotp`, by user id. */
  readonly totpSecrets = new Map<string, Uint8Array>();

  override async replaceTotp(ref: UserRef, secret: Uint8Array): Promise<void> {
    this.totpSecrets.set(ref.userId, secret);
  }
}
