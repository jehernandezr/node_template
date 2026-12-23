import type { Clock } from '@platform/kernel';
import type { AiInteraction } from './ai-interaction.ts';
import { AiInteractionLog } from './ai-interaction-log.ts';

/** `AiInteractionLog` that keeps the calls in memory with the time of the clock, for local runs and tests. */
export class InMemoryAiInteractionLog extends AiInteractionLog {
  private kept: { readonly interaction: AiInteraction; readonly at: Date }[] =
    [];

  constructor(private readonly clock: Clock) {
    super();
  }

  /** The calls kept, oldest first. */
  get interactions(): readonly AiInteraction[] {
    return this.kept.map((entry) => entry.interaction);
  }

  override async record(interaction: AiInteraction): Promise<void> {
    this.kept.push({ interaction, at: this.clock.now() });
  }

  override async forgetUser(userId: string): Promise<number> {
    return this.keepOnly((entry) => entry.interaction.userId !== userId);
  }

  override async purgeCompleted(before: Date): Promise<number> {
    return this.keepOnly((entry) => entry.at >= before);
  }

  private keepOnly(
    predicate: (entry: {
      readonly at: Date;
      readonly interaction: AiInteraction;
    }) => boolean,
  ): number {
    const before = this.kept.length;
    this.kept = this.kept.filter(predicate);
    return before - this.kept.length;
  }
}
