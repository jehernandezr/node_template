/** Limits and timeout of the call that lists the unfinished sagas of a tenant in a service. */
export const TenantSagaLimits = {
  /** Most sagas one call lists, newest first. */
  maxListed: 50,
  /** Maximum length of a saga type or an error code. */
  fieldMaxLength: 120,
  /** Timeout for reading the sagas of a tenant. */
  listTimeoutMs: 3_000,
} as const;
