import type { QueryRunner } from 'typeorm';
import { TenantMoveErrorCode } from '../../errors/tenant-move-error-code.enum.ts';
import { TenantMoveError } from '../../errors/tenant-move.error.ts';
import type { RowPage } from './row-page.ts';
import { SqlIdentifier } from './sql-identifier.ts';
import type { TableChecksum } from './table-checksum.ts';
import type { TenantRowFilter } from './tenant-row-filter.ts';

/** What the copy needs to know about a table, read from the PostgreSQL catalog. */
export interface TableShape {
  readonly table: string;
  /** Columns that are written; generated ones are not. */
  readonly columns: readonly string[];
  /** Columns of the primary key, in order. */
  readonly keyColumns: readonly string[];
  /** SQL type of each key column, to compare the cursor. */
  readonly keyTypes: readonly string[];
  /** Whether it has `updated_at`, the marker for delta rounds. */
  readonly hasUpdatedAt: boolean;
}

/** Order of rows by key in the copy reads. */
export enum SortDirection {
  Ascending = 'ASC',
  Descending = 'DESC',
}

/** A key range of a table: after `after` and up to `upTo`, inclusive. Without an end, it is unbounded. */
export interface KeyRange {
  readonly after?: readonly string[] | null;
  readonly upTo?: readonly string[] | null;
}

/** How a row key is compared with a cursor. */
export enum KeyComparison {
  After = '>',
  UpTo = '<=',
}

interface PageRow {
  readonly row: string;
  readonly updated_at?: string;
  readonly [key: `k${number}`]: string;
}

/**
 * The statements of a table copy. It reads rows as JSON text, without passing them through JavaScript numbers,
 * and writes with `json_populate_recordset`, so each type returns to its exact value. Everything filters by the tenant in `$1`.
 * The manifest tables have no entities and the copy keys on their primary key read from the catalog, so this class and
 * the logical replication transfer are the only places outside `EntityQueries` that compose SQL.
 */
export class TableCopier {
  private static readonly ALIAS = 't';
  private static readonly UPDATED_AT = 'updated_at';

  constructor(
    private readonly shape: TableShape,
    private readonly filter: TenantRowFilter,
  ) {}

  /**
   * Reads the columns, primary key and `updated_at` of a table from the catalog.
   * @param runner Connection of the shard.
   * @param table Table to read.
   * @returns The table shape.
   * @throws TenantMoveError `InvalidManifest` if the table does not exist or has no primary key.
   */
  static async shapeOf(
    runner: QueryRunner,
    table: string,
  ): Promise<TableShape> {
    const columns: { name: string; generated: boolean }[] = await runner.query(
      `SELECT a.attname AS name, a.attgenerated <> '' AS generated
         FROM pg_attribute a
        WHERE a.attrelid = to_regclass($1) AND a.attnum > 0 AND NOT a.attisdropped
        ORDER BY a.attnum`,
      [table],
    );
    const keys: { name: string; type: string }[] = await runner.query(
      `SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type
         FROM pg_index i
         JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, position) ON true
         JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
        WHERE i.indrelid = to_regclass($1) AND i.indisprimary
        ORDER BY k.position`,
      [table],
    );
    if (columns.length === 0 || keys.length === 0) {
      throw new TenantMoveError(
        TenantMoveErrorCode.InvalidManifest,
        'The table does not exist or has no primary key',
        { table },
      );
    }
    return {
      table,
      columns: columns.filter((c) => !c.generated).map((c) => c.name),
      keyColumns: keys.map((k) => k.name),
      keyTypes: keys.map((k) => k.type),
      hasUpdatedAt: columns.some((c) => c.name === TableCopier.UPDATED_AT),
    };
  }

  /**
   * Whether the tenant has at least one row in a manifest table.
   * @param runner Connection of the shard.
   * @param filter Tenant condition of the manifest.
   * @param table Table to look in.
   * @param tenantId Tenant to look for.
   * @returns `true` when it has a row.
   */
  static async holdsRows(
    runner: QueryRunner,
    filter: TenantRowFilter,
    table: string,
    tenantId: string,
  ): Promise<boolean> {
    const rows: unknown[] = await runner.query(
      `SELECT 1 FROM ${SqlIdentifier.quoteTable(table)} ${TableCopier.ALIAS} WHERE ${filter.where(table, TableCopier.ALIAS)} LIMIT 1`,
      [tenantId],
    );
    return rows.length > 0;
  }

  /**
   * Whether the table has `updated_at` for the delta rounds.
   * @returns `true` when it has `updated_at`.
   */
  tracksUpdates(): boolean {
    return this.shape.hasUpdatedAt;
  }

  /**
   * Key of the tenant's last row, or `null` if it has none.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @returns The key, or `null`.
   */
  async lastKey(
    runner: QueryRunner,
    tenantId: string,
  ): Promise<readonly string[] | null> {
    const rows: PageRow[] = await runner.query(
      `SELECT ${this.keySelect()} FROM ${this.from()} WHERE ${this.where()} ORDER BY ${this.keyOrder(SortDirection.Descending)} LIMIT 1`,
      [tenantId],
    );
    const [row] = rows;
    return row === undefined ? null : this.keyOf(row);
  }

  /**
   * Latest `updated_at` of the tenant rows, as text.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @returns The latest update, or `null`.
   */
  async latestUpdate(
    runner: QueryRunner,
    tenantId: string,
  ): Promise<string | null> {
    const rows: { latest: string | null }[] = await runner.query(
      `SELECT max(t."updated_at")::text AS latest FROM ${this.from()} WHERE ${this.where()}`,
      [tenantId],
    );
    return rows[0]?.latest ?? null;
  }

  /**
   * Tenant rows with a key greater than `after` and up to `upTo`, in key order.
   * @param runner Connection of the source.
   * @param tenantId Tenant to read.
   * @param after Key to start after.
   * @param limit Page size.
   * @param upTo Last key to read, or `null` for no end.
   * @returns The page, or `null` when empty.
   */
  async readAfterKey(
    runner: QueryRunner,
    tenantId: string,
    after: readonly string[] | null,
    limit: number,
    upTo: readonly string[] | null,
  ): Promise<RowPage | null> {
    const params: unknown[] = [tenantId];
    const cursor = this.range({ after, upTo }, params);
    params.push(limit);
    const rows: PageRow[] = await runner.query(
      `SELECT row_to_json(t)::text AS row, ${this.keySelect()} FROM ${this.from()} ` +
        `WHERE ${this.where()}${cursor} ORDER BY ${this.keyOrder(SortDirection.Ascending)} LIMIT $${params.length}`,
      params,
    );
    return this.page(rows);
  }

  /**
   * Key of the tenant row that is `position` rows after `after`, or `null` if there are not that many.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @param after Key to start after.
   * @param position Rows to skip.
   * @returns The key, or `null` past the end.
   */
  async keyAt(
    runner: QueryRunner,
    tenantId: string,
    after: readonly string[] | null,
    position: number,
  ): Promise<readonly string[] | null> {
    const params: unknown[] = [tenantId];
    const cursor = this.range({ after }, params);
    params.push(position - 1);
    const rows: PageRow[] = await runner.query(
      `SELECT ${this.keySelect()} FROM ${this.from()} WHERE ${this.where()}${cursor} ` +
        `ORDER BY ${this.keyOrder(SortDirection.Ascending)} OFFSET $${params.length} LIMIT 1`,
      params,
    );
    const [row] = rows;
    return row === undefined ? null : this.keyOf(row);
  }

  /**
   * Tenant rows changed between `since` and `until`, in `updated_at` and key order, after the cursor.
   * @param runner Connection of the source.
   * @param tenantId Tenant to read.
   * @param window Changes window.
   * @param after Page to start after.
   * @param limit Page size.
   * @returns The page, or `null` when empty.
   */
  async readChangedSince(
    runner: QueryRunner,
    tenantId: string,
    window: { readonly since: string; readonly until: string },
    after: RowPage | null,
    limit: number,
  ): Promise<RowPage | null> {
    const params: unknown[] = [tenantId, window.since, window.until];
    let cursor = '';
    if (after?.lastUpdatedAt !== undefined) {
      params.push(after.lastUpdatedAt);
      const updatedAt = `$${params.length}::timestamptz`;
      cursor =
        ` AND (t."updated_at" > ${updatedAt} OR (t."updated_at" = ${updatedAt} AND ` +
        `${this.keyCompare(after.lastKey, KeyComparison.After, params)}))`;
    }
    params.push(limit);
    const rows: PageRow[] = await runner.query(
      `SELECT row_to_json(t)::text AS row, t."updated_at"::text AS updated_at, ${this.keySelect()} ` +
        `FROM ${this.from()} WHERE ${this.where()} AND t."updated_at" BETWEEN $2::timestamptz AND $3::timestamptz${cursor} ` +
        `ORDER BY t."updated_at", ${this.keyOrder(SortDirection.Ascending)} LIMIT $${params.length}`,
      params,
    );
    return this.page(rows);
  }

  /**
   * Writes the rows to the target: inserts the new ones and updates only those that changed.
   * @returns how many rows it inserted or changed.
   * @param runner Connection of the target.
   * @param rows Rows as JSON text.
   */
  async upsert(runner: QueryRunner, rows: readonly string[]): Promise<number> {
    if (rows.length === 0) {
      return 0;
    }
    const columns = this.shape.columns.map((c) => SqlIdentifier.quote(c));
    const list = columns.join(', ');
    const keys = this.shape.keyColumns.map((c) => SqlIdentifier.quote(c));
    const updatable = this.shape.columns
      .filter((c) => !this.shape.keyColumns.includes(c))
      .map((c) => SqlIdentifier.quote(c));
    const onConflict =
      updatable.length === 0
        ? 'DO NOTHING'
        : `DO UPDATE SET ${updatable.map((c) => `${c} = EXCLUDED.${c}`).join(', ')} ` +
          `WHERE (${updatable.map((c) => `t.${c}`).join(', ')}) IS DISTINCT FROM ` +
          `(${updatable.map((c) => `EXCLUDED.${c}`).join(', ')})`;
    const written: unknown[] = await runner.query(
      `INSERT INTO ${this.table()} AS t (${list}) ` +
        `SELECT ${list} FROM json_populate_recordset(NULL::${this.table()}, $1::json) ` +
        `ON CONFLICT (${keys.join(', ')}) ${onConflict} RETURNING 1`,
      [`[${rows.join(',')}]`],
    );
    return written.length;
  }

  /**
   * Keys of the tenant rows in the range, as row text, to look them up on the other side.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @param range Key range.
   * @param limit Page size.
   * @returns The keys and the last one, or `null`.
   */
  async keysIn(
    runner: QueryRunner,
    tenantId: string,
    range: KeyRange,
    limit: number,
  ): Promise<{
    readonly ids: readonly string[];
    readonly lastKey: readonly string[];
  } | null> {
    const params: unknown[] = [tenantId];
    const cursor = this.range(range, params);
    params.push(limit);
    const rows: (PageRow & { id: string })[] = await runner.query(
      `SELECT ${this.rowKey()} AS id, ${this.keySelect()} FROM ${this.from()} ` +
        `WHERE ${this.where()}${cursor} ORDER BY ${this.keyOrder(SortDirection.Ascending)} LIMIT $${params.length}`,
      params,
    );
    const last = rows.at(-1);
    return last === undefined
      ? null
      : { ids: rows.map((row) => row.id), lastKey: this.keyOf(last) };
  }

  /**
   * Of the given keys, those that exist for the tenant.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @param ids Keys to look for.
   * @returns The keys that exist.
   */
  async existing(
    runner: QueryRunner,
    tenantId: string,
    ids: readonly string[],
  ): Promise<ReadonlySet<string>> {
    const rows: { id: string }[] = await runner.query(
      `SELECT ${this.rowKey()} AS id FROM ${this.from()} WHERE ${this.where()} AND ${this.rowKey()} = ANY($2::text[])`,
      [tenantId, [...ids]],
    );
    return new Set(rows.map((row) => row.id));
  }

  /**
   * Deletes the tenant rows with those keys.
   * @param runner Connection of the target.
   * @param tenantId Tenant of the rows.
   * @param ids Keys to delete.
   */
  async deleteKeys(
    runner: QueryRunner,
    tenantId: string,
    ids: readonly string[],
  ): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await runner.query(
      `DELETE FROM ${this.from()} WHERE ${this.where()} AND ${this.rowKey()} = ANY($2::text[])`,
      [tenantId, [...ids]],
    );
  }

  /**
   * Deletes up to `limit` tenant rows. Returns how many it deleted.
   * @param runner Connection of the shard.
   * @param tenantId Tenant of the rows.
   * @param limit Maximum to delete.
   * @returns How many were deleted.
   */
  async deleteBatch(
    runner: QueryRunner,
    tenantId: string,
    limit: number,
  ): Promise<number> {
    const result = await runner.query(
      `DELETE FROM ${this.table()} WHERE ctid IN (SELECT t.ctid FROM ${this.from()} WHERE ${this.where()} LIMIT $2)`,
      [tenantId, limit],
      true,
    );
    return result.affected ?? 0;
  }

  /**
   * Count and checksum of the tenant rows, of the whole table or of a key range. The sum is
   * computed over the columns in name order, not over the whole row: the physical column order can
   * differ between source and target if a migration added them in a different order.
   * @param runner Connection of the shard.
   * @param tenantId Tenant to read.
   * @param range Key range; the whole table when empty.
   * @returns The count and checksum.
   */
  async checksum(
    runner: QueryRunner,
    tenantId: string,
    range: KeyRange = {},
  ): Promise<TableChecksum> {
    const params: unknown[] = [tenantId];
    const cursor = this.range(range, params);
    const rows: { rows: string; checksum: string }[] = await runner.query(
      `SELECT count(*)::text AS rows, md5(coalesce(string_agg(md5(${this.projection()}::text), '' ORDER BY ${this.keyOrder(SortDirection.Ascending)}), '')) AS checksum ` +
        `FROM ${this.from()} WHERE ${this.where()}${cursor}`,
      params,
    );
    const [row] = rows;
    return { rows: Number(row?.rows ?? 0), checksum: row?.checksum ?? '' };
  }

  /**
   * Sets `column` to `value` in the tenant rows that have a different value.
   * @param runner Connection of the target.
   * @param tenantId Tenant of the rows.
   * @param column Region column.
   * @param value New region.
   */
  async assign(
    runner: QueryRunner,
    tenantId: string,
    column: string,
    value: string,
  ): Promise<void> {
    const target = `${TableCopier.ALIAS}.${SqlIdentifier.quote(column)}`;
    await runner.query(
      `UPDATE ${this.from()} SET ${SqlIdentifier.quote(column)} = $2 WHERE ${this.where()} AND ${target} IS DISTINCT FROM $2`,
      [tenantId, value],
    );
  }

  private page(rows: readonly PageRow[]): RowPage | null {
    const last = rows.at(-1);
    if (last === undefined) {
      return null;
    }
    return {
      rows: rows.map((row) => row.row),
      lastKey: this.keyOf(last),
      ...(last.updated_at !== undefined && { lastUpdatedAt: last.updated_at }),
    };
  }

  private keyOf(row: PageRow): readonly string[] {
    return this.shape.keyColumns.map((_, index) => row[`k${index}`]);
  }

  /** ` AND ...` conditions for the key range; appends the values to `params`. */
  private range(range: KeyRange, params: unknown[]): string {
    const after = range.after ?? null;
    const upTo = range.upTo ?? null;
    const lower =
      after === null
        ? ''
        : ` AND ${this.keyCompare(after, KeyComparison.After, params)}`;
    const upper =
      upTo === null
        ? ''
        : ` AND ${this.keyCompare(upTo, KeyComparison.UpTo, params)}`;
    return `${lower}${upper}`;
  }

  /** `(key) <op> (values)` with each value cast to its type; appends the values to `params`. */
  private keyCompare(
    key: readonly string[],
    operator: KeyComparison,
    params: unknown[],
  ): string {
    const values = key.map((value, index) => {
      params.push(value);
      return `$${params.length}::${this.shape.keyTypes[index]}`;
    });
    return `(${this.keyColumns().join(', ')}) ${operator} (${values.join(', ')})`;
  }

  /** `ROW(...)` with the columns written by the copy, in name order. */
  private projection(): string {
    const columns = [...this.shape.columns]
      .sort()
      .map((column) => `${TableCopier.ALIAS}.${SqlIdentifier.quote(column)}`);
    return `ROW(${columns.join(', ')})`;
  }

  private keySelect(): string {
    return this.keyColumns()
      .map((column, index) => `${column}::text AS k${index}`)
      .join(', ');
  }

  private keyOrder(direction: SortDirection): string {
    return this.keyColumns()
      .map((column) => `${column} ${direction}`)
      .join(', ');
  }

  private rowKey(): string {
    return `ROW(${this.keyColumns().join(', ')})::text`;
  }

  private keyColumns(): string[] {
    return this.shape.keyColumns.map(
      (column) => `${TableCopier.ALIAS}.${SqlIdentifier.quote(column)}`,
    );
  }

  private where(): string {
    return this.filter.where(this.shape.table, TableCopier.ALIAS);
  }

  private from(): string {
    return `${this.table()} ${TableCopier.ALIAS}`;
  }

  private table(): string {
    return SqlIdentifier.quoteTable(this.shape.table);
  }
}
