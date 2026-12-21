import type { FeatureFlagSetting } from '@contracts/platform';

/** The feature flag rules of one service, as the backoffice shows them. */
export interface ServiceFeatureFlags {
  service: string;
  /** Whether an operator can store and remove rules in this service. */
  editable: boolean;
  flags: FeatureFlagSetting[];
}

/** The service whose flags an operator reads. */
export interface ServiceFlagsRequest {
  service: string;
}

/** The rule an operator stores for a flag of a service, with the reason. */
export interface PutServiceFlagRequest {
  service: string;
  flag: string;
  enabled: boolean;
  rolloutPercent: number;
  users: string[];
  tenants: string[];
  plans: string[];
  groups: string[];
  variant: string | null;
  reason: string;
}

/** The stored rule an operator removes from a service, with the reason. */
export interface RemoveServiceFlagRequest {
  service: string;
  flag: string;
  reason: string;
}
