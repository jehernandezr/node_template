import { inspect } from 'node:util';
import { TerminationSignal } from './termination-signal.enum.ts';
import type { TerminationTarget } from './termination-target.ts';

/**
 * Stops a service when its process receives SIGTERM or SIGINT. The shutdown is the bounded one of
 * `RunningService.stop`, and the listeners stay until it finishes, so no other listener of the signal ends the process
 * first; then the signal is raised again with them removed, so the process ends as the signal ends it. A shutdown that
 * fails or runs out of grace writes its error to stderr, which Node writes synchronously to files, pipes and
 * terminals on Linux, and then ends the process with code 1. Repeated signals join the shutdown already running.
 */
export class ProcessTermination {
  private static readonly FAILURE_EXIT_CODE = 1;
  private readonly listeners = new Map<TerminationSignal, () => void>();
  private terminating = false;

  constructor(private readonly target: TerminationTarget) {}

  /**
   * Listens for the termination signals until the shutdown one of them starts has finished, or `release` is called.
   * @param stop Stops the service; it settles once everything is closed.
   */
  watch(stop: () => Promise<void>): void {
    this.release();
    for (const signal of Object.values(TerminationSignal)) {
      const listener = (): void => {
        void this.terminate(signal, stop);
      };
      this.listeners.set(signal, listener);
      this.target.on(signal, listener);
    }
  }

  /** Removes the listeners, so a stopped service leaves none on the process. */
  release(): void {
    for (const [signal, listener] of this.listeners) {
      this.target.removeListener(signal, listener);
    }
    this.listeners.clear();
  }

  private async terminate(
    signal: TerminationSignal,
    stop: () => Promise<void>,
  ): Promise<void> {
    if (this.terminating) {
      return;
    }
    this.terminating = true;
    try {
      await stop();
    } catch (error) {
      this.release();
      this.target.stderr.write(`${inspect(error)}\n`);
      this.target.exit(ProcessTermination.FAILURE_EXIT_CODE);
      return;
    }
    this.release();
    this.target.kill(this.target.pid, signal);
  }
}
