import type { ResilienceErrorOptions } from './resilience-error.ts';
import { ResilienceError } from './resilience-error.ts';
import { ResilienceErrorCode } from './resilience-error-code.enum.ts';

/** The dependency's bulkhead has no free slot or room in the queue; the call did not run. */
export class BulkheadFullError extends ResilienceError {
  constructor(
    policy: string,
    dependencyKey: string,
    options: ResilienceErrorOptions = {},
  ) {
    super(
      ResilienceErrorCode.BulkheadFull,
      `Bulkhead full for policy "${policy}"`,
      { ...options, details: { policy, dependencyKey } },
    );
  }
}
