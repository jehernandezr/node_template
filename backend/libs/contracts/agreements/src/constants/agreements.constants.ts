/** Limits of agreements. Every text and list in the contract is bounded by one of these values. */
export const AgreementsLimits = {
  keyMax: 64,
  titleMax: 200,
  languageMax: 35,
  audienceValueMax: 64,
  audiencesMax: 20,
  /** Longest grace period of a major change before it blocks, in days. */
  graceDaysMax: 365,
  userAgentMax: 512,
  /** Digits of an acceptance code. */
  codeLength: 6,
  /** Minutes an acceptance code can be used. */
  codeTtlMinutes: 10,
  /** Wrong tries before an acceptance code stops working. */
  codeAttemptsMax: 5,
  /** Days files keeps the evidence PDF of an acceptance under its compliance lock (ten years). */
  evidenceLockDays: 3650,
} as const;
