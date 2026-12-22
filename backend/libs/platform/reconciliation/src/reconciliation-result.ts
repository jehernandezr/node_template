import type { Decimal } from '@platform/kernel';
import type { Movement } from './movement.ts';

/** Movements a rule paired; `difference` is the external sum minus the internal sum. */
export interface MovementMatch {
  readonly ruleId: string;
  readonly internalIds: readonly string[];
  readonly externalIds: readonly string[];
  readonly difference: Decimal;
}

/** What `Reconciler.reconcile` returns: the matches and, as exceptions, every movement no rule paired. */
export interface ReconciliationResult {
  readonly matches: readonly MovementMatch[];
  readonly unmatchedInternal: readonly Movement[];
  readonly unmatchedExternal: readonly Movement[];
}
