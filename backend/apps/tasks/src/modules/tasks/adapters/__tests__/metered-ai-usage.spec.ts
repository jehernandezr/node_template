import { UsageMetric } from '@contracts/billing';
import type { AiUsageEntry } from '@platform/ai';
import { UsageRecorder } from '@platform/metering';
import { MeteredAiUsage } from '../metered-ai-usage.ts';

/** Keeps what it is asked to record. */
class RecordingUsage extends UsageRecorder {
  readonly recorded: [string, UsageMetric, number | undefined][] = [];

  override async record(
    tenantId: string,
    metric: UsageMetric,
    quantity?: number,
  ): Promise<void> {
    this.recorded.push([tenantId, metric, quantity]);
  }
}

const entry = (inputTokens: number, outputTokens: number): AiUsageEntry => ({
  tenantId: 'tenant-1',
  userId: 'user-1',
  purpose: 'task-assistant@1',
  model: 'claude-test',
  usage: {
    inputTokens,
    outputTokens,
    cacheReadTokens: 400,
    cacheWriteTokens: 0,
  },
});

describe('MeteredAiUsage', () => {
  it('meters the input and output tokens of a call as ai_tokens of the tenant', async () => {
    const usage = new RecordingUsage();

    await new MeteredAiUsage(usage).record(entry(120, 30));

    expect(usage.recorded).toEqual([['tenant-1', UsageMetric.AiTokens, 150]]);
  });

  it('records nothing for a call without tokens', async () => {
    const usage = new RecordingUsage();

    await new MeteredAiUsage(usage).record(entry(0, 0));

    expect(usage.recorded).toEqual([]);
  });
});
