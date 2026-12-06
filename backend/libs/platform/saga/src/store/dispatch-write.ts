import type { StepLogEntry } from '../model/step-log-entry.ts';
import type { FencedWrite } from './fenced-write.ts';

/** Guarded write that records the dispatch of a step. */
export interface DispatchWrite extends FencedWrite {
  readonly step: StepLogEntry;
}
