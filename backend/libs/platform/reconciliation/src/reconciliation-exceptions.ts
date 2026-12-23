import type { ExceptionChanges } from './exception-changes.ts';
import type { ReconciliationException } from './reconciliation-exception.ts';
import type { ReconciliationResult } from './reconciliation-result.ts';

/**
 * The exceptions of the service's reconciliations. A run is recorded by name: each unmatched movement it has no
 * exception for opens one, and an open exception whose movement the run matched is closed, so running a reconciliation
 * again after the late statement arrives clears what it explains. An exception has one owner at a time and is
 * resolved with a note.
 */
export abstract class ReconciliationExceptions {
  /** Most exceptions `open` returns. */
  static readonly MAX_LIST = 100;
  /** Note of an exception a later run matched. */
  static readonly MATCHED_LATER = 'Matched when the run was reconciled again.';

  /**
   * Records the outcome of a run.
   * @param run Name of the run.
   * @param result Outcome of `Reconciler.reconcile`.
   * @param at Time of the run.
   * @returns How many exceptions it opened and closed.
   */
  abstract record(
    run: string,
    result: ReconciliationResult,
    at: Date,
  ): Promise<ExceptionChanges>;

  /**
   * The open exceptions, oldest first.
   * @param limit Most to return, at most `MAX_LIST`.
   * @returns The exceptions.
   */
  abstract open(limit: number): Promise<ReconciliationException[]>;

  /**
   * One exception.
   * @param exceptionId Id of the exception.
   * @returns The exception, or null if there is none.
   */
  abstract find(exceptionId: string): Promise<ReconciliationException | null>;

  /**
   * Gives an open exception to a person.
   * @param exceptionId Id of the exception.
   * @param ownerId Person who will work it.
   * @returns `true` if the exception was open.
   */
  abstract assign(exceptionId: string, ownerId: string): Promise<boolean>;

  /**
   * Closes an open exception.
   * @param exceptionId Id of the exception.
   * @param resolvedBy Person who resolved it.
   * @param resolution What explains or fixed the movement.
   * @param at Time of the resolution.
   * @returns `true` if the exception was open.
   */
  abstract resolve(
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
    at: Date,
  ): Promise<boolean>;
}
