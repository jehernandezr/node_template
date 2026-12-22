import type { IdGenerator } from '@platform/kernel';
import { ExceptionStatus } from './exception-status.enum.ts';
import type { ExceptionChanges } from './exception-changes.ts';
import { MovementSide } from './movement-side.enum.ts';
import type { ReconciliationException } from './reconciliation-exception.ts';
import { ReconciliationExceptions } from './reconciliation-exceptions.ts';
import type { ReconciliationResult } from './reconciliation-result.ts';

/** `ReconciliationExceptions` in memory, for a process without a database and for tests. */
export class InMemoryReconciliationExceptions extends ReconciliationExceptions {
  private readonly exceptions = new Map<string, ReconciliationException>();

  /** @param ids Generator of the exception ids. */
  constructor(private readonly ids: IdGenerator) {
    super();
  }

  override async record(
    run: string,
    result: ReconciliationResult,
    at: Date,
  ): Promise<ExceptionChanges> {
    const matched = new Set([
      ...result.matches.flatMap((match) =>
        match.internalIds.map((id) => `${MovementSide.Internal}:${id}`),
      ),
      ...result.matches.flatMap((match) =>
        match.externalIds.map((id) => `${MovementSide.External}:${id}`),
      ),
    ]);
    let closed = 0;
    for (const exception of this.exceptions.values()) {
      if (
        exception.run === run &&
        exception.status === ExceptionStatus.Open &&
        matched.has(`${exception.side}:${exception.movement.movementId}`)
      ) {
        this.exceptions.set(exception.exceptionId, {
          ...exception,
          status: ExceptionStatus.Resolved,
          resolution: ReconciliationExceptions.MATCHED_LATER,
          resolvedAt: at,
        });
        closed += 1;
      }
    }
    const unmatched = [
      ...result.unmatchedInternal.map((movement) => ({
        side: MovementSide.Internal,
        movement,
      })),
      ...result.unmatchedExternal.map((movement) => ({
        side: MovementSide.External,
        movement,
      })),
    ].filter(
      ({ side, movement }) =>
        ![...this.exceptions.values()].some(
          (exception) =>
            exception.run === run &&
            exception.side === side &&
            exception.movement.movementId === movement.movementId,
        ),
    );
    for (const { side, movement } of unmatched) {
      const exceptionId = this.ids.next().toString();
      this.exceptions.set(exceptionId, {
        exceptionId,
        run,
        side,
        movement,
        status: ExceptionStatus.Open,
        ownerId: null,
        resolution: null,
        resolvedBy: null,
        createdAt: at,
        resolvedAt: null,
      });
    }
    return { opened: unmatched.length, closed };
  }

  override async open(limit: number): Promise<ReconciliationException[]> {
    return [...this.exceptions.values()]
      .filter((exception) => exception.status === ExceptionStatus.Open)
      .sort(
        (a, b) =>
          a.createdAt.getTime() - b.createdAt.getTime() ||
          a.exceptionId.localeCompare(b.exceptionId),
      )
      .slice(0, Math.min(limit, ReconciliationExceptions.MAX_LIST));
  }

  override async find(
    exceptionId: string,
  ): Promise<ReconciliationException | null> {
    return this.exceptions.get(exceptionId) ?? null;
  }

  override async assign(
    exceptionId: string,
    ownerId: string,
  ): Promise<boolean> {
    const exception = this.exceptions.get(exceptionId);
    if (exception?.status !== ExceptionStatus.Open) {
      return false;
    }
    this.exceptions.set(exceptionId, { ...exception, ownerId });
    return true;
  }

  override async resolve(
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
    at: Date,
  ): Promise<boolean> {
    const exception = this.exceptions.get(exceptionId);
    if (exception?.status !== ExceptionStatus.Open) {
      return false;
    }
    this.exceptions.set(exceptionId, {
      ...exception,
      status: ExceptionStatus.Resolved,
      resolvedBy,
      resolution,
      resolvedAt: at,
    });
    return true;
  }
}
