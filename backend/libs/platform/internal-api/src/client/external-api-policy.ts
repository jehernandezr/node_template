import { PolicyName, type ResiliencePolicyConfig } from '@platform/resilience';
import { CallMetadata } from '../contract/call-metadata.ts';

/**
 * Resilience policy for outgoing service-to-service calls. The
 * `InternalApiModule` registers it with `ResilienceModule.forFeature`. The breaker
 * is per target service: the `InternalClient` uses the first segment of the
 * call id as `dependencyKey`.
 */
export class ExternalApiPolicy {
  static readonly NAME = PolicyName.of('external-api');

  /**
   * Attempt time and retries of a call that does not declare its own.
   * They come from `CallMetadata` so the default call budget
   * (`callBudgetMs`) and what the policy actually does do not diverge.
   */
  static readonly CONFIG: ResiliencePolicyConfig = {
    timeoutMs: CallMetadata.DEFAULT_TIMEOUT_MS,
    retry: { policy: CallMetadata.DEFAULT_RETRY_POLICY },
    circuitBreaker: { consecutiveFailures: 5, halfOpenAfterMs: 30_000 },
  };
}
