import type { TerminationSignal } from './termination-signal.enum.js';

/** What `ProcessTermination` uses of the process: the signal listeners and the ways the process ends. */
export interface TerminationTarget {
  readonly pid: number;
  on(signal: TerminationSignal, listener: () => void): unknown;
  removeListener(signal: TerminationSignal, listener: () => void): unknown;
  kill(pid: number, signal: TerminationSignal): unknown;
  emitWarning(warning: Error): void;
  exit(code: number): unknown;
}
