import type { TerminationSignal } from './termination-signal.enum.ts';

/**
 * What `ProcessTermination` uses of the process: the signal listeners, the ways the process ends and the stderr a
 * failed shutdown is written to before the exit.
 */
export interface TerminationTarget {
  readonly pid: number;
  on(signal: TerminationSignal, listener: () => void): unknown;
  removeListener(signal: TerminationSignal, listener: () => void): unknown;
  kill(pid: number, signal: TerminationSignal): unknown;
  readonly stderr: { write(text: string): unknown };
  exit(code: number): unknown;
}
