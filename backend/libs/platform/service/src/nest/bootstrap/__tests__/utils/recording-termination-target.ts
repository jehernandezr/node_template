import { EventEmitter } from 'node:events';
import { TerminationSignal } from '../../termination-signal.enum.js';
import type { TerminationTarget } from '../../termination-target.js';

/**
 * Process double for `ProcessTermination`: the test delivers the signals, as Node does by emitting them, and how the
 * process ended is recorded. The real `process` cannot take a test signal: under Jest other listeners of the test
 * tooling would end the test process.
 */
export class RecordingTerminationTarget implements TerminationTarget {
  readonly pid = 4242;
  readonly kills: TerminationSignal[] = [];
  readonly exits: number[] = [];
  readonly errors: string[] = [];
  readonly stderr = {
    write: (text: string): boolean => {
      this.errors.push(text);
      return true;
    },
  };
  private readonly emitter = new EventEmitter();

  on(signal: TerminationSignal, listener: () => void): this {
    this.emitter.on(signal, listener);
    return this;
  }

  removeListener(signal: TerminationSignal, listener: () => void): this {
    this.emitter.removeListener(signal, listener);
    return this;
  }

  kill(_pid: number, signal: TerminationSignal): boolean {
    this.kills.push(signal);
    return true;
  }

  exit(code: number): void {
    this.exits.push(code);
  }

  /**
   * Delivers a signal as the operating system would.
   * @param signal Signal to deliver.
   */
  send(signal: TerminationSignal = TerminationSignal.Terminate): void {
    this.emitter.emit(signal);
  }

  /** How many listeners the process has for the termination signals. */
  listeners(): number {
    return Object.values(TerminationSignal).reduce(
      (count, signal) => count + this.emitter.listenerCount(signal),
      0,
    );
  }
}
