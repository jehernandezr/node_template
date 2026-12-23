import type { Type } from '@nestjs/common';
import type { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';

export interface AiModuleOptions {
  /** Where each call's tokens go, such as an adapter that publishes them as metered usage for billing. */
  readonly usage: Type<AiUsageRecorder>;
  /**
   * Whether the module provides Voyage AI as the global `EmbeddingProvider`, which `SearchModule` picks up for hybrid
   * search. It then requires `VOYAGE_API_KEY`.
   */
  readonly embeddings?: boolean;
  /**
   * Whether the model sees placeholders instead of the emails, phones, card and identity numbers of the conversation
   * (`RedactingLlmProvider`). On unless a service turns it off, for example one whose prompts need the real values.
   */
  readonly redactPersonalData?: boolean;
}
