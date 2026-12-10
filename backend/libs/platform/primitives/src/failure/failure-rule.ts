import type { FailureKind } from '@platform/kernel';

/**
 * Rule that an adapter registers to translate its provider's errors
 * (Postgres, AWS, Valkey) into a failure class.
 */
export abstract class FailureRule {
  /**
   * Returns the failure class declared by `error`, or `null` if the rule says nothing.
   * @param error Error to classify.
   * @returns The kind, or `null`.
   */
  abstract classify(error: object): FailureKind | null;
}
