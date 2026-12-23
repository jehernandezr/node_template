import { ScheduledJob, type Clock, type JobContext } from '@platform/kernel';
import type { ExchangeWindow } from './exchange-window.ts';

/**
 * A scheduled job that exchanges files with a partner only while its window is open: it runs on its schedule, such as
 * every few minutes, and a run outside the window does nothing. Files that arrive meanwhile wait for the next open run.
 */
export abstract class ExchangeWindowJob extends ScheduledJob {
  /**
   * @param window Window of the partner.
   * @param clock Clock that tells whether it is open.
   */
  protected constructor(
    private readonly window: ExchangeWindow,
    private readonly clock: Clock,
  ) {
    super();
  }

  /**
   * Exchanges the files when the window is open.
   * @param context Run context, with its abort signal.
   */
  override async run(context: JobContext): Promise<void> {
    if (this.window.isOpen(this.clock.now())) {
      await this.exchange(context);
    }
  }

  /**
   * Sends and collects the files of the partner.
   * @param context Run context, with its abort signal.
   */
  protected abstract exchange(context: JobContext): Promise<void>;
}
