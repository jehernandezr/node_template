import type { LlmUsage } from '../llm/llm-types.ts';

/** Usage of one model call, by tenant, user and what asked for it. */
export interface AiUsageEntry {
  readonly tenantId: string;
  readonly userId: string | null;
  readonly purpose: string;
  readonly model: string;
  readonly usage: LlmUsage;
}
