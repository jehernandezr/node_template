import type {
  TenantMoveProgress,
  TenantMoveTableCheck,
  TenantMoveTableProgress,
  TenantMoveVerification,
} from '@contracts/platform';
import type { Clock } from '@platform/kernel';
import type { DataSource, QueryRunner } from 'typeorm';
import type { TenantMoveManifest } from '../../manifest/tenant-move-manifest.ts';
import { TenantDataTransfer } from '../tenant-data-transfer.ts';
import type { ShardLocation } from '@platform/persistence';
import type { ConnectedTransfer } from '../typeorm/connected-transfer.ts';
import type { ShardConnections } from '../typeorm/shard-connections.ts';
import type { TenantTransfer } from '../tenant-transfer.ts';
import { TransferBudget } from '../transfer-budget.ts';
import type { RowPage } from './row-page.ts';
import { ForeignKeyRound } from './foreign-key-round.ts';
import { TableCopier } from './table-copier.ts';
import type { TableChecksum } from './table-checksum.ts';
import { TenantRowFilter } from './tenant-row-filter.ts';
import { TenantSession } from './tenant-session.ts';
import { TransferCheckpoints } from './transfer-checkpoints.ts';

/** `BatchTenantDataTransfer` settings, from the `TENANT_MOVE_*` configuration. */
export interface BatchTransferOptions {
  readonly batchSize: number;
  readonly callBudgetMs: number;
  readonly deltaMarginMs: number;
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
    const budget = transfer.budget ?? this.newBudget();
    const tables: TenantMoveTableProgress[] = [];
    let changed = 0;
    for (const copier of await this.copiers(transfer.source)) {
      const copied = await this.copy(
        transfer,
        copier.table,
        copier.copier,
        budget,
      );
      changed += copied;
      tables.push({ table: copier.table, copiedRows: copied, pendingRows: 0 });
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
    const budget = transfer.budget ?? this.newBudget();
    const caught: {
      table: string;
      copier: TableCopier;
      check: TenantMoveTableCheck;
    }[] = [];
    for (const { table, copier } of await this.copiers(transfer.source)) {
      const check = await this.verifyTable(transfer, table, copier, budget);
      caught.push({ table, copier, check });
    }
    const differing = caught.filter(
      ({ check }) => !BatchTenantDataTransfer.matches(check),
    );
    for (const { table, copier } of [...differing].reverse()) {
      await this.prune(transfer, table, copier, budget);
    }
    for (const entry of differing) {
      entry.check = await this.compare(
        transfer,
        entry.table,
        entry.copier,
        budget,
      );
      if (BatchTenantDataTransfer.matches(entry.check)) {
        await this.markVerified(transfer, entry.table, entry.check);
      } else {
        await this.onTarget(transfer, (runner) =>
          this.checkpoints.restart(runner, transfer.moveId, entry.table),
        );
      }
    }
    const tables = caught.map(({ check }) => check);
    const verified = tables.every((check) =>
      BatchTenantDataTransfer.matches(check),
    );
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

  /**
   * The last round of a table and its comparison and, if it differs, its reconciliation, continuing where the previous
   * call left off. Once the reconciliation started, the copy rounds are not repeated: the walk rewrites whatever they
   * would. A finished walk keeps its cursor at the last source key, so the next call only rechecks the tail until
   * `prune` has run. A table that matches is recorded as verified, so a later call skips it.
   */
  private async verifyTable(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<TenantMoveTableCheck> {
    const checkpoint = await this.onTarget(transfer, (runner) =>
      this.checkpoints.read(runner, transfer.moveId, table),
    );
    if (checkpoint.verified !== undefined) {
      return BatchTenantDataTransfer.checkOf(
        table,
        checkpoint.verified,
        checkpoint.verified,
      );
    }
    let check: TenantMoveTableCheck | undefined;
    if (checkpoint.reconciledKey === undefined) {
      await this.copyNewRows(transfer, table, copier, budget);
      if (copier.tracksUpdates()) {
        await this.copyChangedRows(transfer, table, copier, budget);
      }
      check = await this.compare(transfer, table, copier, budget);
    }
    if (check === undefined || !BatchTenantDataTransfer.matches(check)) {
      await this.reconcile(
        transfer,
        table,
        copier,
        budget,
        checkpoint.reconciledKey,
      );
      check = await this.compare(transfer, table, copier, budget);
    }
    if (BatchTenantDataTransfer.matches(check)) {
      await this.markVerified(transfer, table, check);
    }
    return check;
  }

  private async markVerified(
    transfer: ConnectedTransfer,
    table: string,
    check: TenantMoveTableCheck,
  ): Promise<void> {
    await this.onTarget(transfer, (runner) =>
      this.checkpoints.verified(runner, transfer.moveId, table, {
        rows: check.sourceRows,
        checksum: check.sourceChecksum,
      }),
    );
  }

  /**
   * Initial copy and one delta round of a table. Returns how many rows it inserted or changed on the target. A table without
   * `updated_at` (a log like `login_attempts`) only receives its new rows: rereading it in full on every RPC
   * would always exhaust the deadline on it. What changed or was deleted there is fixed by `verify` in ranges.
   */
  private async copy(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<number> {
    const initial = await this.copyNewRows(transfer, table, copier, budget);
    if (!copier.tracksUpdates()) {
      return initial;
    }
    const delta = await this.copyChangedRows(transfer, table, copier, budget);
    return initial + delta;
  }

  private async copyNewRows(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<number> {
    let after = await this.onTarget(transfer, (runner) =>
      copier.lastKey(runner, transfer.tenantId),
    );
    const upTo = await this.onSource(transfer, (runner) =>
      copier.lastKey(runner, transfer.tenantId),
    );
    let written = 0;
    while (upTo !== null) {
      budget.check(table);
      const cursor = after;
      const page = await this.onSource(transfer, (runner) =>
        copier.readAfterKey(
          runner,
          transfer.tenantId,
          cursor,
          this.options.batchSize,
          upTo,
        ),
      );
      if (page === null) {
        return written;
      }
      written += await this.onTarget(transfer, (runner) =>
        copier.upsert(runner, page.rows),
      );
      after = page.lastKey;
    }
    return written;
  }

  /**
   * Rereads what changed from the target mark minus the margin up to the latest source change at the start,
   * so the round finishes even if writes continue. Without `updated_at`, the table is reread in full up to the last
   * source key: identical rows are not rewritten.
   */
  private async copyChangedRows(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<number> {
    const since = await this.deltaStart(transfer, copier);
    const until =
      since === null
        ? null
        : await this.onSource(transfer, (runner) =>
            copier.latestUpdate(runner, transfer.tenantId),
          );
    const upTo = await this.onSource(transfer, (runner) =>
      copier.lastKey(runner, transfer.tenantId),
    );
    let after = null as RowPage | null;
    let written = 0;
    while (upTo !== null) {
      budget.check(table);
      const cursor = after;
      const page: RowPage | null = await this.onSource(transfer, (runner) =>
        since === null || until === null
          ? copier.readAfterKey(
              runner,
              transfer.tenantId,
              cursor?.lastKey ?? null,
              this.options.batchSize,
              upTo,
            )
          : copier.readChangedSince(
              runner,
              transfer.tenantId,
              { since, until },
              cursor,
              this.options.batchSize,
            ),
      );
      if (page === null) {
        return written;
      }
      written += await this.onTarget(transfer, (runner) =>
        copier.upsert(runner, page.rows),
      );
      after = page;
    }
    return written;
  }

  /** Start of the delta round, or `null` to reread the whole table. */
  private async deltaStart(
    transfer: ConnectedTransfer,
    copier: TableCopier,
  ): Promise<string | null> {
    if (!copier.tracksUpdates()) {
      return null;
    }
    const latest = await this.onTarget(transfer, (runner) =>
      copier.latestUpdate(runner, transfer.tenantId),
    );
    if (latest === null) {
      return null;
    }
    return new Date(
      new Date(latest).getTime() - this.options.deltaMarginMs,
    ).toISOString();
  }

  /**
   * Walks the table in ranges of `batchSize` source rows from `from` and rewrites the source rows of each range that
   * differs. The target rows the source no longer has are left to `prune`, which runs children first afterwards.
   */
  private async reconcile(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
    from: readonly string[] | undefined,
  ): Promise<void> {
    let after: readonly string[] | null = from ?? null;
    for (;;) {
      budget.check(table);
      const start = after;
      const upTo = await this.onSource(transfer, (runner) =>
        copier.keyAt(runner, transfer.tenantId, start, this.options.batchSize),
      );
      const range = { after: start, upTo };
      const source = await this.onSource(transfer, (runner) =>
        copier.checksum(runner, transfer.tenantId, range),
      );
      const target = await this.onTarget(transfer, (runner) =>
        copier.checksum(runner, transfer.tenantId, range),
      );
      if (
        !BatchTenantDataTransfer.matches(
          BatchTenantDataTransfer.checkOf(table, source, target),
        )
      ) {
        const page = await this.onSource(transfer, (runner) =>
          copier.readAfterKey(
            runner,
            transfer.tenantId,
            start,
            this.options.batchSize,
            upTo,
          ),
        );
        await this.onTarget(transfer, (runner) =>
          copier.upsert(runner, page?.rows ?? []),
        );
      }
      if (upTo === null) {
        return;
      }
      after = upTo;
      await this.onTarget(transfer, (runner) =>
        this.checkpoints.reconciledUpTo(runner, transfer.moveId, table, upTo),
      );
    }
  }

  /**
   * Deletes from the target, in pages of `batchSize` keys from the last checkpoint, the rows the frozen source no
   * longer has. It runs children first, so the foreign key of a child never blocks deleting its parent.
   */
  private async prune(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<void> {
    const checkpoint = await this.onTarget(transfer, (runner) =>
      this.checkpoints.read(runner, transfer.moveId, table),
    );
    if (checkpoint.verified !== undefined || checkpoint.pruned === true) {
      return;
    }
    let after: readonly string[] | null = checkpoint.prunedKey ?? null;
    for (;;) {
      budget.check(table);
      const cursor = after;
      const keys = await this.onTarget(transfer, (runner) =>
        copier.keysIn(
          runner,
          transfer.tenantId,
          { after: cursor, upTo: null },
          this.options.batchSize,
        ),
      );
      if (keys !== null) {
        const present = await this.onSource(transfer, (runner) =>
          copier.existing(runner, transfer.tenantId, keys.ids),
        );
        const gone = keys.ids.filter((id) => !present.has(id));
        await this.onTarget(transfer, (runner) =>
          copier.deleteKeys(runner, transfer.tenantId, gone),
        );
      }
      after = keys?.lastKey ?? null;
      await this.onTarget(transfer, (runner) =>
        this.checkpoints.prunedUpTo(runner, transfer.moveId, table, after),
      );
      if (after === null) {
        return;
      }
    }
  }

  private async compare(
    transfer: ConnectedTransfer,
    table: string,
    copier: TableCopier,
    budget: TransferBudget,
  ): Promise<TenantMoveTableCheck> {
    budget.check(table);
    const source = await this.onSource(transfer, (runner) =>
      copier.checksum(runner, transfer.tenantId),
    );
    const target = await this.onTarget(transfer, (runner) =>
      copier.checksum(runner, transfer.tenantId),
    );
    return BatchTenantDataTransfer.checkOf(table, source, target);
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

  private onSource<T>(
    transfer: ConnectedTransfer,
    fn: (runner: QueryRunner) => Promise<T>,
  ): Promise<T> {
    return this.session.run(transfer.source, transfer.tenantId, fn);
  }

  private onTarget<T>(
    transfer: ConnectedTransfer,
    fn: (runner: QueryRunner) => Promise<T>,
  ): Promise<T> {
    return this.session.run(transfer.target, transfer.tenantId, fn);
  }

  private static checkOf(
    table: string,
    source: TableChecksum,
    target: TableChecksum,
  ): TenantMoveTableCheck {
    return {
      table,
      sourceRows: source.rows,
      targetRows: target.rows,
      sourceChecksum: source.checksum,
      targetChecksum: target.checksum,
    };
  }

  private static matches(check: TenantMoveTableCheck): boolean {
    return (
      check.sourceRows === check.targetRows &&
      check.sourceChecksum === check.targetChecksum
    );
  }
}
