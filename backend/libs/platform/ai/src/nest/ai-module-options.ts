import type { FactoryProvider, Type } from '@nestjs/common';
import type { AiInteractionLog } from '../interactions/ai-interaction-log.ts';
import type { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';

export interface AiModuleOptions {
  /** Where each call's tokens go, such as an adapter that publishes them as metered usage for billing. */
  readonly usage: Type<AiUsageRecorder>;
  /**
   * How to build the log where each call is kept with its texts redacted, for audit and support, such as a factory of
   * `TypeOrmAiInteractionLog`; what it injects must be global. The service runs the retention job and deletes a user's
   * calls when it erases them. Without it, no call is kept.
   */
  readonly interactions?: Omit<FactoryProvider<AiInteractionLog>, 'provide'>;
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
