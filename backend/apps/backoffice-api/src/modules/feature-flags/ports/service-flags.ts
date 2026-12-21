import type { ServiceFeatureFlags } from '@contracts/backoffice-api';
import type {
  FeatureFlagChangeResult,
  FeatureFlagRule,
} from '@contracts/platform';

/** Reads and changes the feature flag rules of the services the backoffice reaches, through their internal API. */
export abstract class ServiceFlags {
  /**
   * The rules of a service.
   * @param service Service name.
   * @returns Its rules and whether an operator can change them.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract flags(service: string): Promise<ServiceFeatureFlags>;

  /**
   * Stores the rule of a flag.
   * @param service Service name.
   * @param rule Rule to store.
   * @returns What the service did.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract put(
    service: string,
    rule: FeatureFlagRule,
  ): Promise<FeatureFlagChangeResult>;

  /**
   * Removes the stored rule of a flag.
   * @param service Service name.
   * @param flag Flag name.
   * @returns What the service did.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract remove(
    service: string,
    flag: string,
  ): Promise<FeatureFlagChangeResult>;
}
