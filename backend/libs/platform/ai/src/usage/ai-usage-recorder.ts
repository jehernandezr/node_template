import type { AiUsageEntry } from './ai-usage-entry.ts';

/**
 * Port where each model call's tokens go: the service publishes them as metered usage for billing and quotas.
 */
export abstract class AiUsageRecorder {
  /**
   * Records the tokens of one call.
   * @param entry Who, what for, which model and how many tokens.
   */
  abstract record(entry: AiUsageEntry): Promise<void>;
}
