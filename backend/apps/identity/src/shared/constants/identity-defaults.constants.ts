import { DurationMs } from '@platform/kernel';

/** Defaults and caps of identity. Those the configuration can change are named `default...`. */
export const IdentityDefaults = {
  defaultAccessTokenTtlMs: 10 * DurationMs.Minute,
  defaultSessionIdleTtlMs: DurationMs.Day,
  defaultSessionAbsoluteTtlMs: 30 * DurationMs.Day,
  erasureGraceDays: 7,
  /** Grace in which the session token of the previous generation does not revoke the session (two tabs refreshing at once). */
  refreshGraceMs: 5_000,
  /** How much `idleExpiresAt` is extended on each refresh. */
  refreshExtensionMs: DurationMs.Day,
  emailVerificationTtlMs: DurationMs.Day,
  passwordResetTtlMs: 30 * DurationMs.Minute,
  pendingAuthenticationTtlMs: 10 * DurationMs.Minute,
  deviceNonceTtlMs: 5 * DurationMs.Minute,
  webAuthnChallengeTtlMs: 5 * DurationMs.Minute,
  invitationTtlMs: 7 * DurationMs.Day,
  /** A reservation of `identity_lookup` without a user is swept after an hour. */
  reservedLookupMaxAgeMs: DurationMs.Hour,
  passwordMinLength: 12,
  passwordMaxLength: 128,
  defaultMfaRecoveryBaseHours: 24,
  /** Window in which recoveries are counted to double the wait. */
  mfaRecoveryWindowDays: 90,
  /** Doublings of the recovery wait at most: 24 h, 48 h and 96 h with the default base. */
  mfaRecoveryMaxDoublings: 2,
  /** A recovery not confirmed within this time after it becomes available expires. */
  mfaRecoveryConfirmWindowMs: 3 * DurationMs.Day,
  defaultApiKeyRotationGraceHours: 24,
  apiKeyPrefixLength: 12,
  apiKeySecretBytes: 32,
  /** Months of retention of `login_attempts`. */
  loginAttemptRetentionMonths: 12,
  /** A device signature with more skew than this is rejected. */
  deviceSignatureSkewMs: DurationMs.Minute,
  /** Bytes of the secret of an opaque token. */
  opaqueSecretBytes: 32,
} as const;
