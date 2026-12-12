/** Limits of the sagas contract. */
export const SagasLimits = {
  /** Longest deadline a start may ask for, in hours: one day, the default lifetime of a saga. */
  maxDeadlineHours: 24,
} as const;
