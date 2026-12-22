import type { LongJobContext } from '../../long-job-handler.ts';
import { LongJobHandler } from '../../long-job-handler.ts';

/** Runs each attempt with the script a test gives, and records the checkpoints the attempts started from. */
export class ScriptedLongJobHandler extends LongJobHandler<string, number> {
  readonly startedFrom: (number | null)[] = [];

  constructor(
    readonly kind: string,
    private readonly script: (
      payload: string,
      context: LongJobContext<number>,
    ) => Promise<void>,
  ) {
    super();
  }

  /** Records the checkpoint and runs the script. */
  async run(payload: string, context: LongJobContext<number>): Promise<void> {
    this.startedFrom.push(context.checkpoint);
    await this.script(payload, context);
  }
}
