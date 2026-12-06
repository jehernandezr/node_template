import type { PolicyName } from '../policy/policy-name.ts';
import type { DependencyEntry } from '../policy/dependency-entry.ts';
import type { ResiliencePolicyConfig } from '../policy/resilience-policy-config.ts';
import type {
  ResilienceCallOptions,
  ResilientOperation,
} from './resilience-call-options.ts';

/** A call already resolved against its policy, ready for the executor. */
export interface PolicyCall<T> {
  readonly name: PolicyName;
  readonly dependencyKey: string;
  readonly config: ResiliencePolicyConfig;
  readonly entry: DependencyEntry;
  readonly fn: ResilientOperation<T>;
  readonly options: ResilienceCallOptions;
}
