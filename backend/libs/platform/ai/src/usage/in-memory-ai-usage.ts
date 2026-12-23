import type { AiUsageEntry } from './ai-usage-entry.ts';
import { AiUsageRecorder } from './ai-usage-recorder.ts';

/** `AiUsageRecorder` that keeps the entries in memory, for local runs and tests. */
export class InMemoryAiUsage extends AiUsageRecorder {
  readonly entries: AiUsageEntry[] = [];

  override async record(entry: AiUsageEntry): Promise<void> {
    this.entries.push(entry);
  }

  /**
   * Adds up the input and output tokens of a tenant.
   * @param tenantId The tenant.
   * @returns Input plus output tokens of every recorded call.
   */
  tokensOf(tenantId: string): number {
    return this.entries
      .filter((entry) => entry.tenantId === tenantId)
      .reduce(
        (sum, entry) =>
          sum + entry.usage.inputTokens + entry.usage.outputTokens,
        0,
      );
  }
}
