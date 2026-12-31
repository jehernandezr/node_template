import type {
  TenantMoveProgress,
  TenantMoveTableProgress,
  TenantMoveVerification,
} from '@contracts/platform';
import type { Clock } from '@platform/kernel';
import type { DataSource } from 'typeorm';
import type { TenantMoveManifest } from '../../manifest/tenant-move-manifest.ts';
import { TenantDataTransfer } from '../tenant-data-transfer.ts';
import type { ShardLocation } from '@platform/persistence';
import type { ConnectedTransfer } from '../typeorm/connected-transfer.ts';
import type { ShardConnections } from '../typeorm/shard-connections.ts';
import type { TenantTransfer } from '../tenant-transfer.ts';
import { TransferBudget } from '../transfer-budget.ts';
import { ForeignKeyRound } from './foreign-key-round.ts';
import { TableCopier } from './table-copier.ts';
import { TableTransfer, type TableTransferOptions } from './table-transfer.ts';
import { TenantRowFilter } from './tenant-row-filter.ts';
import { TenantSession } from './tenant-session.ts';
import { TransferCheckpoints } from './transfer-checkpoints.ts';

/** `BatchTenantDataTransfer` settings, from the `TENANT_MOVE_*` configuration. */
export interface BatchTransferOptions extends TableTransferOptions {
  readonly callBudgetMs: number;
  readonly caughtUpRows: number;
}

/**
 * Batch copy. It keeps no state between calls: the initial copy continues from the highest key the
 * target already has (ids are UUIDv7 and grow over time), and each delta round rereads from the latest `updated_at`
 * on the target minus a margin. Writes are `INSERT ... ON CONFLICT` by primary key, so repeating a
 * batch duplicates nothing.
 *
 * A table without `updated_at` only copies its new rows in the `sync` rounds. Its changes, hard deletes and
 * transactions that commit later than the margin are not seen by the delta rounds: they are
 * fixed by `verify`, which with the tenant frozen compares count and sum of each table and, parents first, reconciles
 * the tables that differ in ranges of `batchSize` rows: it compares each range and only rewrites those that differ.
 * Only in the tables that still differ it then deletes, children first, the target rows the source no longer has, so a
 * parent is never deleted while a child still references it. Progress is stored in `tenant_move_checkpoints` on the target, so a table that does not fit in one
 * call's deadline continues on the next.
 */
export class BatchTenantDataTransfer extends TenantDataTransfer {
  private readonly filter: TenantRowFilter;
  private readonly session = new TenantSession();
  private readonly checkpoints = new TransferCheckpoints();

  constructor(
    private readonly manifest: TenantMoveManifest,
    private readonly connections: ShardConnections,
    private readonly clock: Clock,
    private readonly options: BatchTransferOptions,
  ) {
    super();
    this.filter = new TenantRowFilter(manifest);
  }

  /**
   * Copies the rows written since the last round, table by table.
   * @throws TenantMoveError `RoundPending` if a child row reaches the target before its parent.
   */
  override async sync(move: TenantTransfer): Promise<TenantMoveProgress> {
    return ForeignKeyRound.run(() => this.syncRound(move));
  }

  /**
   * Compares and reconciles each table with the tenant frozen.
   * @throws TenantMoveError `RoundPending` if a child row reaches the target before its parent.
   */
  override async verify(move: TenantTransfer): Promise<TenantMoveVerification> {
    return ForeignKeyRound.run(() => this.verifyRound(move));
  }

  private async syncRound(move: TenantTransfer): Promise<TenantMoveProgress> {
    const transfer = await this.connections.connect(move);
    const tables: TenantMoveTableProgress[] = [];
    let changed = 0;
    for (const entry of await this.tablesOf(transfer)) {
      const copiedRows = await entry.copy();
      changed += copiedRows;
      tables.push({ table: entry.table, copiedRows, pendingRows: 0 });
    }
    return { tables, caughtUp: changed <= this.options.caughtUpRows };
  }

  /**
   * Catches up, compares and, if it differs, reconciles every table, parents first, so a child row never reaches the
   * target before its parent. Only the tables that still differ go on: their rows the source no longer has are deleted
   * children first, so a child never blocks deleting its parent, and they are compared again.
   */
  private async verifyRound(
    move: TenantTransfer,
  ): Promise<TenantMoveVerification> {
    const transfer = await this.connections.connect(move);
    const checked = [];
    for (const entry of await this.tablesOf(transfer)) {
      checked.push({ entry, check: await entry.verify() });
    }
    const differing = checked.filter(
      ({ check }) => !TableTransfer.matches(check),
    );
    for (const { entry } of [...differing].reverse()) {
      await entry.prune();
    }
    for (const item of differing) {
      item.check = await item.entry.recheck();
    }
    const tables = checked.map(({ check }) => check);
    const verified = tables.every((check) => TableTransfer.matches(check));
    if (verified) {
      await this.checkpoints.forget(
        transfer.target,
        transfer.moveId,
        this.tableNames(),
      );
    }
    return { verified, tables };
  }

  override async abort(move: TenantTransfer): Promise<void> {
    const transfer = await this.connections.connect(move);
    await this.purge(
      transfer.tenantId,
      transfer.target,
      transfer.budget ?? this.newBudget(),
    );
    await this.checkpoints.forget(
      transfer.target,
      transfer.moveId,
      this.tableNames(),
    );
  }

  override async cleanup(
    tenantId: string,
    source: ShardLocation,
    budget: TransferBudget = this.newBudget(),
  ): Promise<void> {
    await this.purge(tenantId, await this.connections.get(source), budget);
  }

  override async assignRegion(
    tenantId: string,
    location: ShardLocation,
    region: string,
  ): Promise<void> {
    const target = await this.connections.get(location);
    const columns = new Map(
      this.manifest
        .tables()
        .flatMap((entry) =>
          entry.regionColumn === undefined
            ? []
            : [[entry.table, entry.regionColumn] as const],
        ),
    );
    for (const { table, copier } of await this.copiers(target)) {
      const column = columns.get(table);
      if (column !== undefined) {
        await this.session.run(target, tenantId, (runner) =>
          copier.assign(runner, tenantId, column, region),
        );
      }
    }
  }

  /** Deletes the tenant rows from the manifest tables, children first. */
  private async purge(
    tenantId: string,
    dataSource: DataSource,
    budget: TransferBudget,
  ): Promise<void> {
    const copiers = await this.copiers(dataSource);
    for (const { table, copier } of [...copiers].reverse()) {
      let deleted: number;
      do {
        budget.check(table);
        deleted = await this.session.run(dataSource, tenantId, (runner) =>
          copier.deleteBatch(runner, tenantId, this.options.batchSize),
        );
      } while (deleted > 0);
    }
  }

  /** The tables of the manifest, parents first, under one budget. */
  private async tablesOf(
    transfer: ConnectedTransfer,
  ): Promise<TableTransfer[]> {
    const budget = transfer.budget ?? this.newBudget();
    const copiers = await this.copiers(transfer.source);
    return copiers.map(
      ({ table, copier }) =>
        new TableTransfer(transfer, table, copier, budget, this.options),
    );
  }

  private newBudget(): TransferBudget {
    return new TransferBudget(this.clock, this.options.callBudgetMs);
  }

  private tableNames(): string[] {
    return this.manifest.tables().map((entry) => entry.table);
  }

  private async copiers(
    dataSource: DataSource,
  ): Promise<{ readonly table: string; readonly copier: TableCopier }[]> {
    const runner = dataSource.createQueryRunner('master');
    try {
      const result = [];
      for (const entry of this.manifest.tables()) {
        const shape = await TableCopier.shapeOf(runner, entry.table);
        result.push({
          table: entry.table,
          copier: new TableCopier(shape, this.filter),
        });
      }
      return result;
    } finally {
      await runner.release();
    }
  }
}
