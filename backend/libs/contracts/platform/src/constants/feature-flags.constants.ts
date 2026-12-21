/** Limits and timeouts of the RPCs that read and change the feature flag rules of a service. */
export const FeatureFlagLimits = {
  /** Most rules one service keeps and lists. */
  maxRules: 200,
  /** Maximum length of a flag name. */
  flagMaxLength: 100,
  /** Most users, tenants, plans or groups one rule names. */
  maxTargets: 100,
  /** Maximum length of a user, tenant, plan or group a rule names. */
  targetMaxLength: 200,
  /** Maximum length of the variant of a rule. */
  variantMaxLength: 100,
  /** Highest rollout percentage. */
  maxRolloutPercent: 100,
  /** Timeout for listing the rules. */
  readTimeoutMs: 3_000,
  /** Timeout for storing or removing a rule. */
  writeTimeoutMs: 3_000,
} as const;
