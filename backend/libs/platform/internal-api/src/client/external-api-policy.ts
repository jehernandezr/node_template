import { PolicyName, type ResiliencePolicyConfig } from '@platform/resilience';
import { RpcMetadata } from '../contract/rpc-metadata.ts';

/**
 * Resilience policy for outgoing service-to-service calls. The
 * `InternalApiModule` registers it with `ResilienceModule.forFeature`. The breaker
 * is per target service: the `InternalClient` uses the first segment of the
 * RPC id as `dependencyKey`.
 */
export class ExternalApiPolicy {
  static readonly NAME = PolicyName.of('external-api');

  /**
   * Attempt time and retries of an RPC that does not declare its own.
   * They come from `RpcMetadata` so the default call budget
   * (`callBudgetMs`) and what the policy actually does do not diverge.
   */
  static readonly CONFIG: ResiliencePolicyConfig = {
    timeoutMs: RpcMetadata.DEFAULT_TIMEOUT_MS,
    retry: { policy: RpcMetadata.DEFAULT_RETRY_POLICY },
    circuitBreaker: { consecutiveFailures: 5, halfOpenAfterMs: 30_000 },
  };
}
