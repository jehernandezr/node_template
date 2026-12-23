import { Injectable } from '@nestjs/common';
import { AiUsageRecorder, type AiUsageEntry } from '@platform/ai';
import { LoggerPort } from '@platform/observability';

/**
 * `AiUsageRecorder` of the sample assistant: it logs the tokens of each call by tenant, user, purpose and model. The
 * route already counts as an API call against the plan; billing by tokens would publish them as metered usage instead.
 */
@Injectable()
export class LoggedAiUsage extends AiUsageRecorder {
  constructor(private readonly logger: LoggerPort) {
    super();
  }

  override async record(entry: AiUsageEntry): Promise<void> {
    this.logger.info('Model call', {
      tenantId: entry.tenantId,
      userId: entry.userId,
      purpose: entry.purpose,
      model: entry.model,
      inputTokens: entry.usage.inputTokens,
      outputTokens: entry.usage.outputTokens,
      cacheReadTokens: entry.usage.cacheReadTokens,
      cacheWriteTokens: entry.usage.cacheWriteTokens,
    });
  }
}
