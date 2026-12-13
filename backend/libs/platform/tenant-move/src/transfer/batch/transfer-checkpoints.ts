import { TenantMoveCheckpointEntity } from '@platform/adapters-postgres';
import { EntityQueries } from '@platform/persistence';
import { In, type DataSource, type QueryRunner } from 'typeorm';
import type { TableChecksum } from './table-checksum.ts';

/** What a previous call left done of a table's verification. */
export interface TableCheckpoint {
  /** Key of the last reconciled row; the next call continues after it. */
  readonly reconciledKey?: readonly string[];
  /** Key of the last target row checked while pruning; the next call continues after it. */
  readonly prunedKey?: readonly string[];
  /** Whether every target row the source no longer has was already deleted. */
  readonly pruned?: boolean;
  /** Count and sum with which the table matched the frozen source; with it the table is not checked again. */
  readonly verified?: TableChecksum;
}

/**
 * The verification progress of a move in `tenant_move_checkpoints` on the target shard. With the source
 * frozen and the target written only by the move, what is verified stays verified, so a table that does not fit
 * in one RPC's budget finishes over several.
 */
export class TransferCheckpoints {
  /**
   * Reads what a previous call left done of a table's verification.
   * @param runner Connection of the target.
   * @param moveId Move.
   * @param table Table to read.
   * @returns The checkpoint.
   */
  async read(
    runner: QueryRunner,
    moveId: string,
    table: string,
  ): Promise<TableCheckpoint> {
    const row = await runner.manager.findOneBy(TenantMoveCheckpointEntity, {
      moveId,
      tableName: table,
    });
    if (row === null) {
      return {};
    }
    return {
      ...(row.reconciledKey !== null && { reconciledKey: row.reconciledKey }),
      ...(row.prunedKey !== null && { prunedKey: row.prunedKey }),
      ...(row.pruned && { pruned: true }),
      ...(row.verifiedRows !== null &&
        row.verifiedChecksum !== null && {
          verified: {
            rows: row.verifiedRows,
            checksum: row.verifiedChecksum,
          },
        }),
    };
  }

  /**
   * Records up to which key the table was reconciled; without a key, reconciliation starts over.
   * @param runner Connection of the target.
   * @param moveId Move.
   * @param table Table reconciled.
   * @param key Last reconciled key.
   */
  async reconciledUpTo(
    runner: QueryRunner,
    moveId: string,
    table: string,
    key: readonly string[] | undefined,
  ): Promise<void> {
    await TransferCheckpoints.record(
      runner,
      {
        moveId,
        tableName: table,
        reconciledKey: key === undefined ? null : [...key],
      },
      ['reconciledKey'],
    );
  }

  /**
   * Records up to which key the target rows of the table were pruned, or that pruning finished.
   * @param runner Connection to the target shard.
   * @param moveId Move whose progress is recorded.
   * @param table Table being pruned.
   * @param key Last target key checked against the source; `undefined` once the whole table was pruned.
   */
  async prunedUpTo(
    runner: QueryRunner,
    moveId: string,
    table: string,
    key: readonly string[] | null,
  ): Promise<void> {
    await TransferCheckpoints.record(
      runner,
      {
        moveId,
        tableName: table,
        prunedKey: key === null ? null : [...key],
        pruned: key === null,
      },
      ['prunedKey', 'pruned'],
    );
  }

  /**
   * Starts the reconciliation and the pruning of a table over, for a table that still differs after both finished.
   * @param runner Connection to the target shard.
   * @param moveId Move whose progress is reset.
   * @param table Table to start over.
   */
  async restart(
    runner: QueryRunner,
    moveId: string,
    table: string,
  ): Promise<void> {
    await runner.manager.update(
      TenantMoveCheckpointEntity,
      { moveId, tableName: table },
      {
        reconciledKey: null,
        prunedKey: null,
        pruned: false,
        updatedAt: () => 'now()',
      },
    );
  }

  /**
   * Records that a table matched the frozen source with its count and checksum.
   * @param runner Connection of the target.
   * @param moveId Move.
   * @param table Verified table.
   * @param checksum Count and checksum.
   */
  async verified(
    runner: QueryRunner,
    moveId: string,
    table: string,
    checksum: TableChecksum,
  ): Promise<void> {
    await TransferCheckpoints.record(
      runner,
      {
        moveId,
        tableName: table,
        verifiedRows: checksum.rows,
        verifiedChecksum: checksum.checksum,
      },
      ['verifiedRows', 'verifiedChecksum'],
    );
  }

  /**
   * Deletes the move's progress on those tables, when it is no longer needed or the copy is discarded. Only those of one
   * manifest: another copy of the same move may have its own progress on the same shard.
   * @param dataSource Target shard.
   * @param moveId Move.
   * @param tables Tables of the manifest.
   */
  async forget(
    dataSource: DataSource,
    moveId: string,
    tables: readonly string[],
  ): Promise<void> {
    await dataSource.manager.delete(TenantMoveCheckpointEntity, {
      moveId,
      tableName: In([...tables]),
    });
  }

  /** Inserts the checkpoint of a table or overwrites those fields of the stored one, stamping the database time. */
  private static async record(
    runner: QueryRunner,
    values: Pick<TenantMoveCheckpointEntity, 'moveId' | 'tableName'> &
      Partial<TenantMoveCheckpointEntity>,
    fields: readonly (keyof TenantMoveCheckpointEntity & string)[],
  ): Promise<void> {
    await EntityQueries.upsert(
      runner.manager,
      TenantMoveCheckpointEntity,
      { ...values, updatedAt: () => 'now()' },
      {
        conflict: ['moveId', 'tableName'],
        overwrite: [...fields, 'updatedAt'],
      },
    );
  }
}
