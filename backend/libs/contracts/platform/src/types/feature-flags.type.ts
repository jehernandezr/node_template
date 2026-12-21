import type {
  FeatureFlagChange,
  FeatureFlagSource,
} from '../enums/feature-flag.enum.ts';

/** The rule of a feature flag: who gets it and, for a flag that is more than on or off, its value. */
export interface FeatureFlagRule {
  flag: string;
  /** Off turns the flag off for everyone. */
  enabled: boolean;
  /** Percentage of users, from 0 to 100, who get it even if they are not named. */
  rolloutPercent: number;
  users: string[];
  tenants: string[];
  plans: string[];
  groups: string[];
  /** Value of the flag while it applies, `null` for an on or off flag. */
  variant: string | null;
}

/** A rule of a service and where it comes from. */
export interface FeatureFlagSetting extends FeatureFlagRule {
  source: FeatureFlagSource;
}

/** The feature flag rules of a service. */
export interface FeatureFlagList {
  /** Whether an operator can store and remove rules in this service. */
  editable: boolean;
  flags: FeatureFlagSetting[];
}

/** A feature flag of a service, by name. */
export interface FeatureFlagRef {
  flag: string;
}

/** What storing or removing a rule did. */
export interface FeatureFlagChangeResult {
  flag: string;
  change: FeatureFlagChange;
}
