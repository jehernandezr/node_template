import type { CompiledStep } from './compiled-step.ts';

/** Validated saga definition. */
export interface CompiledSaga<TState> {
  readonly type: string;
  readonly steps: readonly CompiledStep<TState>[];
  /**
   * Index of the first forward-only step, or `steps.length` if there is none. Every step before it is undone when the
   * saga fails; the forward-only steps after it are retried until they complete.
   */
  readonly forwardOnlyFrom: number;
  /** Longest time the saga may run before it is undone; a start may shorten it, never lengthen it. */
  readonly maxLifetimeMs: number;
}
