/** Limits of the dead-letter queue reads and redrives. */
export const DeadLetterLimits = {
  /** Most messages one read returns from a queue. */
  maxPeeked: 10,
  /** Maximum length of a queue name, a message type or an error code. */
  fieldMaxLength: 200,
  /** Maximum length of the error a message was dead-lettered with. */
  errorMaxLength: 1_000,
} as const;
