/** Limits and timeouts of the RPCs that list, assign and resolve the reconciliation exceptions of a service. */
export const ReconciliationLimits = {
  /** Most open exceptions one read returns, oldest first. */
  maxExceptions: 100,
  /** Maximum length of an id, run name, reference or counterparty. */
  fieldMaxLength: 200,
  /** Maximum length of the note that resolves an exception. */
  resolutionMaxLength: 1_000,
  /** Signed decimal text of a movement amount, such as `-1250.50`. */
  amountPattern: '^-?\\d{1,30}(\\.\\d{1,18})?$',
  /** Timeout for listing the exceptions. */
  readTimeoutMs: 3_000,
  /** Timeout for assigning or resolving one exception. */
  writeTimeoutMs: 3_000,
} as const;
