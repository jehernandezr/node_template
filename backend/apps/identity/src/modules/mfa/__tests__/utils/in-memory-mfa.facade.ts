import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryRateLimiter, StrictRateLimiter } from '@platform/rate-limit';
import type { UserRef } from '../../../../shared/types/user-ref.type.ts';
import {
  MfaFactor,
  SignInStatus,
  type AuthMethodReference,
  type PendingMfa,
  type SignInResponse,
  type StepUpResult,
} from '@contracts/identity';
import type { PendingPurpose } from '../../../../shared/enums/pending-purpose.enum.ts';
import type { PendingAuthentication } from '../../../../shared/types/pending-authentication.type.ts';
import { MfaFacade } from '../../application/mfa.facade.ts';
import { UserFailureCap } from '../../application/user-failure-cap.ts';
import type { StartPendingInput } from '../../domain/start-pending-input.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/** Pending authentications in memory. The `mfaToken`s are `mfa-1`, `mfa-2`, ... */
export class InMemoryMfaFacade extends MfaFacade {
  private readonly clock = new FixedClock();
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
  ): Promise<PendingAuthentication | null> {
    const found = this.pendings.get(mfaToken);
    return found?.purpose === purpose ? found : null;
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
        accessExpiresAt: this.clock.now().toISOString(),
      },
      mfaVerifiedAt: this.clock.now().toISOString(),
    };
  }

  /** The real cap over an in-memory limiter, so a caller sees the same refusal as in production. */
  readonly failures = new UserFailureCap(
    new StrictRateLimiter(new InMemoryRateLimiter({ clock: new FixedClock() })),
    new RecordingLogger(),
  );

  override checkUnderFailureCap(
    user: UserRef,
    check: () => Promise<boolean>,
  ): Promise<boolean> {
    return this.failures.check(user.userId, check);
  }

  readonly forgotten: UserRef[] = [];

  override async forget(ref: UserRef): Promise<void> {
    this.forgotten.push(ref);
  }
}
