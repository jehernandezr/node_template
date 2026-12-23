import { PurgeableStore } from '@platform/kernel';
import type { AiInteraction } from './ai-interaction.ts';

/**
 * Port where each model call is kept, redacted, for audit and support. The adapter stamps the time; the retention job
 * deletes what is older than the service keeps (`purgeCompleted`) and the erasure of a user deletes theirs.
 */
export abstract class AiInteractionLog extends PurgeableStore {
  /**
   * Keeps one call.
   * @param interaction The call, already redacted.
   */
  abstract record(interaction: AiInteraction): Promise<void>;

  /**
   * Deletes every call of a user, in every tenant.
   * @param userId The erased user.
   * @returns How many calls were deleted.
   */
  abstract forgetUser(userId: string): Promise<number>;
}
