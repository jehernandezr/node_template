/** Where the rule of a feature flag comes from. */
export enum FeatureFlagSource {
  /** `FEATURE_FLAGS` of the deployment; an operator cannot change it, only replace it with a stored rule. */
  Configured = 'configured',
  /** Stored by an operator in the service catalog. */
  Stored = 'stored',
}

/** What a request to store or remove a feature flag rule did. */
export enum FeatureFlagChange {
  Saved = 'saved',
  Removed = 'removed',
  /** No stored rule had that flag. */
  NotFound = 'not_found',
  /** The service reads its rules from the configuration (`FLAGS_STORE` is not `database`). */
  ReadOnly = 'read_only',
  /** The service already keeps the most rules it can. */
  LimitReached = 'limit_reached',
}
