import { Decimal, type IdGenerator } from '@platform/kernel';
import {
  ExceptionStatus,
  MovementSide,
  ReconciliationExceptions,
  type ExceptionChanges,
  type Movement,
  type ReconciliationException,
  type ReconciliationResult,
} from '@platform/reconciliation';
import { In } from 'typeorm';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { ReconciliationExceptionEntity } from '../entities/reconciliation-exception.entity.ts';

/** `ReconciliationExceptions` over the `reconciliation_exceptions` table of the service catalog. */
export class TypeOrmReconciliationExceptions extends ReconciliationExceptions {
  /**
   * @param catalog Managers of the catalog.
   * @param ids Generator of the exception ids.
   */
  constructor(
    private readonly catalog: CatalogEntityManagers,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  override record(
    run: string,
    result: ReconciliationResult,
    at: Date,
  ): Promise<ExceptionChanges> {
    return this.catalog.write(async (manager) => {
      let closed = 0;
      for (const [side, movementIds] of [
        [MovementSide.Internal, result.matches.flatMap((m) => m.internalIds)],
        [MovementSide.External, result.matches.flatMap((m) => m.externalIds)],
      ] as const) {
        if (movementIds.length === 0) {
          continue;
        }
        const update = await manager.update(
          ReconciliationExceptionEntity,
          {
            run,
            side,
            movementId: In(movementIds),
            status: ExceptionStatus.Open,
          },
          {
            status: ExceptionStatus.Resolved,
            resolution: ReconciliationExceptions.MATCHED_LATER,
            resolvedAt: at,
          },
        );
        closed += update.affected ?? 0;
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
      ];
      const known = new Set(
        (
          await manager.find(ReconciliationExceptionEntity, {
            select: { side: true, movementId: true },
            where: {
              run,
              movementId: In(
                unmatched.map(({ movement }) => movement.movementId),
              ),
            },
          })
        ).map((row) => `${row.side}:${row.movementId}`),
      );
      const fresh = unmatched.filter(
        ({ side, movement }) => !known.has(`${side}:${movement.movementId}`),
      );
      if (fresh.length > 0) {
        await manager.insert(
          ReconciliationExceptionEntity,
          fresh.map(({ side, movement }) => ({
            exceptionId: this.ids.next().toString(),
            run,
            side,
            movementId: movement.movementId,
            amount: movement.amount.toString(),
            currency: movement.currency,
            movementDate: movement.date,
            reference: movement.reference,
            counterparty: movement.counterparty,
            status: ExceptionStatus.Open,
            ownerId: null,
            resolution: null,
            resolvedBy: null,
            createdAt: at,
            resolvedAt: null,
          })),
        );
      }
      return { opened: fresh.length, closed };
    });
  }

  override async open(limit: number): Promise<ReconciliationException[]> {
    const rows = await this.catalog.readPrimary((manager) =>
      manager.find(ReconciliationExceptionEntity, {
        where: { status: ExceptionStatus.Open },
        order: { createdAt: 'ASC', exceptionId: 'ASC' },
        take: Math.min(limit, ReconciliationExceptions.MAX_LIST),
      }),
    );
    return rows.map((row) => TypeOrmReconciliationExceptions.exceptionOf(row));
  }

  override async find(
    exceptionId: string,
  ): Promise<ReconciliationException | null> {
    const row = await this.catalog.readPrimary((manager) =>
      manager.findOneBy(ReconciliationExceptionEntity, { exceptionId }),
    );
    return row === null
      ? null
      : TypeOrmReconciliationExceptions.exceptionOf(row);
  }

  override assign(exceptionId: string, ownerId: string): Promise<boolean> {
    return this.catalog.write(async (manager) => {
      const update = await manager.update(
        ReconciliationExceptionEntity,
        { exceptionId, status: ExceptionStatus.Open },
        { ownerId },
      );
      return (update.affected ?? 0) > 0;
    });
  }

  override resolve(
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
    at: Date,
  ): Promise<boolean> {
    return this.catalog.write(async (manager) => {
      const update = await manager.update(
        ReconciliationExceptionEntity,
        { exceptionId, status: ExceptionStatus.Open },
        {
          status: ExceptionStatus.Resolved,
          resolvedBy,
          resolution,
          resolvedAt: at,
        },
      );
      return (update.affected ?? 0) > 0;
    });
  }

  private static exceptionOf(
    row: ReconciliationExceptionEntity,
  ): ReconciliationException {
    const movement: Movement = {
      movementId: row.movementId,
      amount: Decimal.parse(row.amount),
      currency: row.currency,
      date: row.movementDate,
      reference: row.reference,
      counterparty: row.counterparty,
    };
    return {
      exceptionId: row.exceptionId,
      run: row.run,
      side: row.side,
      movement,
      status: row.status,
      ownerId: row.ownerId,
      resolution: row.resolution,
      resolvedBy: row.resolvedBy,
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt,
    };
  }
}
