import { ResilienceError } from './resilience-error.ts';
import { ResilienceErrorCode } from './resilience-error-code.enum.ts';

/** There is no policy registered with that name. */
export class UnknownPolicyError extends ResilienceError {
  constructor(policy: string) {
    super(
      ResilienceErrorCode.UnknownPolicy,
      `Unknown resilience policy "${policy}"`,
      { details: { policy } },
    );
  }
}
