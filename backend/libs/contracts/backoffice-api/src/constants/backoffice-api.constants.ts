/** Size limits of the backoffice-api contract. */
export const BackofficeApiLimits = {
  serviceNameMaxLength: 64,
  /** Most services the jobs page lists. */
  maxServices: 16,
} as const;
