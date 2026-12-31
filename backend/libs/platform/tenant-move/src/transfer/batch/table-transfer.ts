import type { TenantMoveTableCheck } from '@contracts/platform';
import type { QueryRunner } from 'typeorm';
import type { TransferBudget } from '../transfer-budget.ts';
import type { ConnectedTransfer } from '../typeorm/connected-transfer.ts';
import type { RowPage } from './row-page.ts';
import type { TableChecksum } from './table-checksum.ts';
import type { TableCopier } from './table-copier.ts';
import { TenantSession } from './tenant-session.ts';
import { TransferCheckpoints } from './transfer-checkpoints.ts';

/** Page sizes and margins of the copy of a table. */
export interface TableTransferOptions {
  readonly batchSize: number;
  readonly deltaMarginMs: number;
}

/**
 * The transfer of one table within a round of a move. Every step works in batches under the budget of the round and
 * continues where the previous call left off, from the target rows or from the table's checkpoint.
 */
export class TableTransfer {
  private readonly session = new TenantSession();
  private readonly checkpoints = new TransferCheckpoints();

  constructor(
    private readonly transfer: ConnectedTransfer,
    readonly table: string,
    private readonly copier: TableCopier,
    private readonly budget: TransferBudget,
    private readonly options: TableTransferOptions,
  ) {}

  /**
   * Whether both sides of a check have the same rows.
   * @param check Comparison of a table.
   * @returns `true` when count and checksum match.
   */
  static matches(check: TenantMoveTableCheck): boolean {
    return (
      check.sourceRows === check.targetRows &&
      check.sourceChecksum === check.targetChecksum
    );
  }

  /**
   * Initial copy and one delta round. A table without `updated_at` (a log like `login_attempts`) only receives its new
   * rows: rereading it in full on every RPC would always exhaust the deadline on it. What changed or was deleted there
   * is fixed by `verify` in ranges.
   * @returns How many rows it inserted or changed on the target.
   * @throws TenantMoveError `RoundPending` if the budget runs out.
   */
  async copy(): Promise<number> {
    const initial = await this.copyNewRows();
    return this.copier.tracksUpdates()
      ? initial + (await this.copyChangedRows())
      : initial;
  }

  /**
   * The last round of the table and its comparison and, if it differs, its reconciliation. Once the reconciliation
   * started, the copy rounds are not repeated: the walk rewrites whatever they would. A finished walk keeps its cursor
   * at the last source key, so the next call only rechecks the tail until `prune` has run. A table that matches is
   * recorded as verified, so a later call skips it.
   * @returns The comparison.
   * @throws TenantMoveError `RoundPending` if the budget runs out.
   */
  async verify(): Promise<TenantMoveTableCheck> {
    const { verified, reconciledKey } = await this.checkpoint();
    if (verified !== undefined) {
      return this.checkOf(verified, verified);
    }
    if (reconciledKey === undefined) {
      await this.copy();
      const check = await this.compare();
      if (TableTransfer.matches(check)) {
        return check;
      }
    }
    await this.reconcile(reconciledKey ?? null);
    return this.compare();
  }

  /**
   * Compares a pruned table again. One that still differs starts over on the next call.
   * @returns The comparison.
   * @throws TenantMoveError `RoundPending` if the budget runs out.
   */
  async recheck(): Promise<TenantMoveTableCheck> {
    const check = await this.compare();
    if (!TableTransfer.matches(check)) {
      await this.onTarget((runner) =>
        this.checkpoints.restart(runner, this.transfer.moveId, this.table),
      );
    }
    return check;
  }

  /**
   * Deletes from the target, in pages of `batchSize` keys from the last checkpoint, the rows the frozen source no
   * longer has.
   * @throws TenantMoveError `RoundPending` if the budget runs out.
   */
  async prune(): Promise<void> {
    const { tenantId, moveId } = this.transfer;
    const { verified, pruned, prunedKey } = await this.checkpoint();
    if (verified !== undefined || pruned === true) {
      return;
    }
    let after: readonly string[] | null = prunedKey ?? null;
    do {
      this.budget.check(this.table);
      const cursor = after;
      const keys = await this.onTarget((runner) =>
        this.copier.keysIn(
          runner,
          tenantId,
          { after: cursor, upTo: null },
          this.options.batchSize,
        ),
      );
      if (keys !== null) {
        const present = await this.onSource((runner) =>
          this.copier.existing(runner, tenantId, keys.ids),
        );
        const gone = keys.ids.filter((id) => !present.has(id));
        await this.onTarget((runner) =>
          this.copier.deleteKeys(runner, tenantId, gone),
        );
      }
      const next = keys?.lastKey ?? null;
      await this.onTarget((runner) =>
        this.checkpoints.prunedUpTo(runner, moveId, this.table, next),
      );
      after = next;
    } while (after !== null);
  }

  private async copyNewRows(): Promise<number> {
    const { tenantId } = this.transfer;
    const after = await this.onTarget((runner) =>
      this.copier.lastKey(runner, tenantId),
    );
    return this.copyPages(after, await this.lastSourceKey());
  }

  /**
   * Rereads what changed from the target mark minus the margin up to the latest source change at the start, so the
   * round finishes even if writes continue. Without a mark on either side the table is reread in full: identical rows
   * are not rewritten.
   */
  private async copyChangedRows(): Promise<number> {
    const { tenantId } = this.transfer;
    const latest = await this.onTarget((runner) =>
      this.copier.latestUpdate(runner, tenantId),
    );
    const until =
      latest === null
        ? null
        : await this.onSource((runner) =>
            this.copier.latestUpdate(runner, tenantId),
          );
    if (latest === null || until === null) {
      return this.copyPages(null, await this.lastSourceKey());
    }
    const since = new Date(
      new Date(latest).getTime() - this.options.deltaMarginMs,
    ).toISOString();
    return this.writePages((runner, previous) =>
      this.copier.readChangedSince(
        runner,
        tenantId,
        { since, until },
        previous,
        this.options.batchSize,
      ),
    );
  }

  /** Copies the source rows after `after` and up to `upTo`, by key; none when the source is empty. */
  private async copyPages(
    after: readonly string[] | null,
    upTo: readonly string[] | null,
  ): Promise<number> {
    return upTo === null
      ? 0
      : this.writePages((runner, previous) =>
          this.copier.readAfterKey(
            runner,
            this.transfer.tenantId,
            previous?.lastKey ?? after,
            this.options.batchSize,
            upTo,
          ),
        );
  }

  /** Writes on the target every page `read` returns from the source, given the previous one, until it returns none. */
  private async writePages(
    read: (
      runner: QueryRunner,
      previous: RowPage | null,
    ) => Promise<RowPage | null>,
  ): Promise<number> {
    let written = 0;
    let previous: RowPage | null = null;
    for (;;) {
      this.budget.check(this.table);
      const cursor: RowPage | null = previous;
      const page: RowPage | null = await this.onSource((runner) =>
        read(runner, cursor),
      );
      if (page === null) {
        return written;
      }
      written += await this.onTarget((runner) =>
        this.copier.upsert(runner, page.rows),
      );
      previous = page;
    }
  }

  /**
   * Walks the table in ranges of `batchSize` source rows from `from` and rewrites the source rows of each range that
   * differs. The target rows the source no longer has are left to `prune`.
   */
  private async reconcile(from: readonly string[] | null): Promise<void> {
    const { tenantId, moveId } = this.transfer;
    let after = from;
    for (;;) {
      this.budget.check(this.table);
      const start = after;
      const upTo = await this.onSource((runner) =>
        this.copier.keyAt(runner, tenantId, start, this.options.batchSize),
      );
      const range = { after: start, upTo };
      const source = await this.onSource((runner) =>
        this.copier.checksum(runner, tenantId, range),
      );
      const target = await this.onTarget((runner) =>
        this.copier.checksum(runner, tenantId, range),
      );
      if (!TableTransfer.matches(this.checkOf(source, target))) {
        const page = await this.onSource((runner) =>
          this.copier.readAfterKey(
            runner,
            tenantId,
            start,
            this.options.batchSize,
            upTo,
          ),
        );
        await this.onTarget((runner) =>
          this.copier.upsert(runner, page?.rows ?? []),
        );
      }
      if (upTo === null) {
        return;
      }
      after = upTo;
      await this.onTarget((runner) =>
        this.checkpoints.reconciledUpTo(runner, moveId, this.table, upTo),
      );
    }
  }

  /** Compares count and checksum of the whole table, and records it as verified when they match. */
  private async compare(): Promise<TenantMoveTableCheck> {
    const { tenantId, moveId } = this.transfer;
    this.budget.check(this.table);
    const source = await this.onSource((runner) =>
      this.copier.checksum(runner, tenantId),
    );
    const target = await this.onTarget((runner) =>
      this.copier.checksum(runner, tenantId),
    );
    const check = this.checkOf(source, target);
    if (TableTransfer.matches(check)) {
      await this.onTarget((runner) =>
        this.checkpoints.verified(runner, moveId, this.table, source),
      );
    }
    return check;
  }

  private checkpoint() {
    return this.onTarget((runner) =>
      this.checkpoints.read(runner, this.transfer.moveId, this.table),
    );
  }

  private lastSourceKey(): Promise<readonly string[] | null> {
    return this.onSource((runner) =>
      this.copier.lastKey(runner, this.transfer.tenantId),
    );
  }

  private checkOf(
    source: TableChecksum,
    target: TableChecksum,
  ): TenantMoveTableCheck {
    return {
      table: this.table,
      sourceRows: source.rows,
      targetRows: target.rows,
      sourceChecksum: source.checksum,
      targetChecksum: target.checksum,
    };
  }

  private onSource<T>(fn: (runner: QueryRunner) => Promise<T>): Promise<T> {
    return this.session.run(this.transfer.source, this.transfer.tenantId, fn);
  }

  private onTarget<T>(fn: (runner: QueryRunner) => Promise<T>): Promise<T> {
    return this.session.run(this.transfer.target, this.transfer.tenantId, fn);
  }
}
