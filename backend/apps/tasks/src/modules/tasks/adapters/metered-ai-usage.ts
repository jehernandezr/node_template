import { Injectable } from '@nestjs/common';
import { UsageMetric } from '@contracts/billing';
import { AiUsageRecorder, type AiUsageEntry } from '@platform/ai';
import { UsageRecorder } from '@platform/metering';

/**
 * `AiUsageRecorder` of the sample assistant: it meters the input and output tokens of each call to billing as
 * `ai_tokens`, which a plan can limit or price per unit. Cache reads and writes are left out: the provider bills them
 * at a fraction of an input token.
 */
@Injectable()
export class MeteredAiUsage extends AiUsageRecorder {
  constructor(private readonly usage: UsageRecorder) {
    super();
  }

  override async record(entry: AiUsageEntry): Promise<void> {
    const tokens = entry.usage.inputTokens + entry.usage.outputTokens;
    if (tokens > 0) {
      await this.usage.record(entry.tenantId, UsageMetric.AiTokens, tokens);
    }
  }
}
