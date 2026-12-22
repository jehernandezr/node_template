import { TimerScheduler } from '@platform/primitives';
import type { DatabaseTokenProvider } from '@platform/persistence';
import type { Clock } from '@platform/kernel';
import type { DataSource } from 'typeorm';
import { ServiceErrorCode } from '../../errors/service-error-code.enum.ts';
import { ShardMoveError } from '../../errors/shard-move.error.ts';
import type { ShardMoveOptions } from './shard-move-options.ts';
import type { ShardMoveTable } from './shard-move-report.ts';

/** The connection data of a Postgres `DataSource`, with or without replicas. */
interface ConnectionFields {
  readonly host?: string;
  readonly port?: number;
  readonly username?: string;
  readonly database?: string;
}

/**
 * Copies a whole logical shard to its copy on another instance with PostgreSQL logical replication: a publication of
 * every table of the shard but the migrations log, a subscription on the target that copies them and follows every
 * change, and the freeze of the source as a read-only database. The tables keep their default replica identity, so
 * each one needs a primary key; partitioned tables publish through their root, after the target gets the source's
 * partitions.
 *
 * Requires `wal_level=logical` on the source, a role with `REPLICATION` and permission to create subscriptions, to
 * alter the database and to end other sessions (`pg_signal_backend`), and network from the target to the source.
 * Publications, slots and subscriptions have no TypeORM API, so this class composes their SQL.
 */
export class ShardReplication {
  private static readonly PREFIX = 'shard_move_';
  private static readonly NAME_MAX = 63;
  private static readonly MIGRATIONS_TABLE = 'migrations';
  private static readonly POLL_MS = 100;

  private readonly name: string;

  /**
   * @param logicalShard Shard it copies; its publication, slot and subscription are named after it, since slots are
   * shared by the whole server.
   */
  constructor(
    logicalShard: string,
    private readonly tokens: DatabaseTokenProvider,
    private readonly clock: Clock,
    private readonly options: ShardMoveOptions,
  ) {
    this.name =
      `${ShardReplication.PREFIX}${logicalShard.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`.slice(
        0,
        ShardReplication.NAME_MAX,
      );
  }

  /**
   * The tables the move copies: every table of the schema but the migrations log, each partitioned one by its root.
   * @param source Source copy.
   * @returns Their names, in order.
   * @throws ShardMoveError `ShardMoveNotMovable` if a table has no primary key: its updates could not be replicated.
   */
  async tables(source: DataSource): Promise<readonly string[]> {
    const rows: { table: string; keyed: boolean }[] = await source.query(
      `SELECT c.relname AS table,
              EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.oid AND i.indisprimary) AS keyed
         FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = current_schema() AND c.relkind IN ('r', 'p') AND NOT c.relispartition
          AND c.relname <> $1
        ORDER BY c.relname`,
      [ShardReplication.MIGRATIONS_TABLE],
    );
    const unkeyed = rows.filter((row) => !row.keyed).map((row) => row.table);
    if (unkeyed.length > 0) {
      throw new ShardMoveError(
        ServiceErrorCode.ShardMoveNotMovable,
        'Every table of a moving shard needs a primary key',
        { tables: unkeyed.join(',') },
      );
    }
    return rows.map((row) => row.table);
  }

  /**
   * Starts the copy unless it already runs: gives the target the source's partitions, empties the target tables,
   * publishes on the source with its own slot and subscribes the target, which copies every row and then follows.
   * @param source Source copy.
   * @param target Target copy, migrated.
   * @param tables Tables to copy.
   */
  async start(
    source: DataSource,
    target: DataSource,
    tables: readonly string[],
  ): Promise<void> {
    if (await this.isSubscribed(target)) {
      return;
    }
    await this.copyPartitions(source, target);
    await target.query(
      `TRUNCATE ${tables.map((table) => ShardReplication.quote(table)).join(', ')}`,
    );
    const name = this.name;
    const published: unknown[] = await source.query(
      'SELECT 1 FROM pg_publication WHERE pubname = $1',
      [name],
    );
    if (published.length === 0) {
      await source.query(
        `CREATE PUBLICATION ${name} FOR TABLE ${tables.map((table) => ShardReplication.quote(table)).join(', ')} ` +
          'WITH (publish_via_partition_root = true)',
      );
    }
    const slot: unknown[] = await source.query(
      'SELECT 1 FROM pg_replication_slots WHERE slot_name = $1',
      [name],
    );
    if (slot.length === 0) {
      await source.query(
        "SELECT pg_create_logical_replication_slot($1, 'pgoutput')",
        [name],
      );
    }
    const connection = await this.literal(
      target,
      await this.connectionOf(source),
    );
    await target.query(
      `CREATE SUBSCRIPTION ${name} CONNECTION ${connection} PUBLICATION ${name} ` +
        `WITH (create_slot = false, slot_name = '${name}', copy_data = true, run_as_owner = true)`,
    );
  }

  /**
   * Waits until the target copied every table and trails the source by at most `caughtUpBytes`.
   * @param source Source copy.
   * @param target Target copy.
   * @param tables Tables being copied.
   * @throws ShardMoveError `ShardMoveTimeout` if it does not catch up within `copyTimeoutMs`.
   */
  async awaitCaughtUp(
    source: DataSource,
    target: DataSource,
    tables: readonly string[],
  ): Promise<void> {
    await this.poll(this.options.copyTimeoutMs, async () => {
      if (!(await this.initialCopyDone(target, tables.length))) {
        return false;
      }
      return (await this.pendingBytes(source)) <= this.options.caughtUpBytes;
    });
  }

  /**
   * Freezes the source: new sessions only read, and every other client session ends, so no write lands after the
   * last change the target receives. The replication sender is not a client session and keeps running.
   * @param source Source copy.
   */
  async freeze(source: DataSource): Promise<void> {
    await this.alterDatabase(source, 'SET default_transaction_read_only = on');
    await source.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid() AND backend_type = 'client backend'`,
    );
  }

  /**
   * Opens the source to writes again, after a move that gave up before the switch.
   * @param source Source copy.
   */
  async thaw(source: DataSource): Promise<void> {
    await this.alterDatabase(source, 'RESET default_transaction_read_only');
  }

  /**
   * Waits for the target to receive everything the frozen source wrote, then carries the sequences over.
   * @param source Frozen source copy.
   * @param target Target copy.
   * @throws ShardMoveError `ShardMoveTimeout` if the target does not reach the source within `freezeTimeoutMs`.
   */
  async drain(source: DataSource, target: DataSource): Promise<void> {
    const rows: { lsn: string }[] = await source.query(
      'SELECT pg_current_wal_lsn()::text AS lsn',
    );
    const goal = rows[0]?.lsn ?? '0/0';
    await this.poll(this.options.freezeTimeoutMs, async () => {
      const reached: { reached: boolean }[] = await source.query(
        'SELECT confirmed_flush_lsn >= $2::pg_lsn AS reached FROM pg_replication_slots WHERE slot_name = $1',
        [this.name, goal],
      );
      return reached[0]?.reached === true;
    });
    const sequences: { name: string; value: string | null }[] =
      await source.query(
        `SELECT sequencename AS name, last_value::text AS value FROM pg_sequences
          WHERE schemaname = current_schema()`,
      );
    for (const { name, value } of sequences) {
      if (value !== null) {
        await target.query('SELECT setval(quote_ident($1), $2::bigint, true)', [
          name,
          value,
        ]);
      }
    }
  }

  /**
   * Counts the rows of each table on both copies.
   * @param source Frozen source copy.
   * @param target Target copy, drained.
   * @param tables Tables copied.
   * @returns The rows of each table on the target.
   * @throws ShardMoveError `ShardMoveMismatch` if a table holds a different number of rows on each copy.
   */
  async verify(
    source: DataSource,
    target: DataSource,
    tables: readonly string[],
  ): Promise<readonly ShardMoveTable[]> {
    const counted: ShardMoveTable[] = [];
    for (const table of tables) {
      const [expected, actual] = await Promise.all(
        [source, target].map((side) => ShardReplication.count(side, table)),
      );
      if (expected !== actual) {
        throw new ShardMoveError(
          ServiceErrorCode.ShardMoveMismatch,
          'The target copy of the shard differs from the frozen source',
          { table, source: String(expected), target: String(actual) },
        );
      }
      counted.push({ table, rows: actual ?? 0 });
    }
    return counted;
  }

  /**
   * Drops the subscription, the slot and the publication. Idempotent.
   * @param source Source copy.
   * @param target Target copy.
   */
  async stop(source: DataSource, target: DataSource): Promise<void> {
    const name = this.name;
    if (await this.isSubscribed(target)) {
      await target.query(`ALTER SUBSCRIPTION ${name} DISABLE`);
      await target.query(`ALTER SUBSCRIPTION ${name} SET (slot_name = NONE)`);
      await target.query(`DROP SUBSCRIPTION ${name}`);
    }
    await this.poll(this.options.freezeTimeoutMs, async () => {
      const slots: { active: boolean }[] = await source.query(
        'SELECT active FROM pg_replication_slots WHERE slot_name = $1',
        [name],
      );
      const [slot] = slots;
      if (slot === undefined) {
        return true;
      }
      if (slot.active) {
        return false;
      }
      await source.query('SELECT pg_drop_replication_slot($1)', [name]);
      return true;
    });
    await source.query(`DROP PUBLICATION IF EXISTS ${name}`);
  }

  /** A table name read from the catalog, quoted: names come from `pg_class`, so only the quote itself needs escaping. */
  private static quote(table: string): string {
    return `"${table.replace(/"/g, '""')}"`;
  }

  /** `ALTER DATABASE` cannot run in a read-only transaction, so the session leaves read-only mode first. */
  private async alterDatabase(
    source: DataSource,
    change: string,
  ): Promise<void> {
    const runner = source.createQueryRunner('master');
    await runner.connect();
    try {
      await runner.query('SET default_transaction_read_only = off');
      const rows: { name: string }[] = await runner.query(
        'SELECT quote_ident(current_database()) AS name',
      );
      await runner.query(`ALTER DATABASE ${rows[0]?.name ?? ''} ${change}`);
    } finally {
      await runner.release();
    }
  }

  /** Creates on the target each partition of the source it lacks, with the same bounds. */
  private async copyPartitions(
    source: DataSource,
    target: DataSource,
  ): Promise<void> {
    const partitions: { name: string; parent: string; bound: string }[] =
      await source.query(
        `SELECT c.relname AS name, p.relname AS parent, pg_get_expr(c.relpartbound, c.oid) AS bound
           FROM pg_inherits i
           JOIN pg_class c ON c.oid = i.inhrelid
           JOIN pg_class p ON p.oid = i.inhparent
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = current_schema() AND c.relispartition AND c.relkind IN ('r', 'p')
          ORDER BY c.relname`,
      );
    for (const { name, parent, bound } of partitions) {
      await target.query(
        `CREATE TABLE IF NOT EXISTS ${ShardReplication.quote(name)} PARTITION OF ${ShardReplication.quote(parent)} ${bound}`,
      );
    }
  }

  /** pg_subscription is a server-wide catalog: without the filter it would see the subscriptions of other databases. */
  private async isSubscribed(target: DataSource): Promise<boolean> {
    const rows: unknown[] = await target.query(
      `SELECT 1 FROM pg_subscription
        WHERE subname = $1 AND subdbid = (SELECT oid FROM pg_database WHERE datname = current_database())`,
      [this.name],
    );
    return rows.length > 0;
  }

  private async initialCopyDone(
    target: DataSource,
    tables: number,
  ): Promise<boolean> {
    const rows: { total: string; ready: string }[] = await target.query(
      `SELECT count(*)::text AS total, count(*) FILTER (WHERE r.srsubstate = 'r')::text AS ready
         FROM pg_subscription s JOIN pg_subscription_rel r ON r.srsubid = s.oid
        WHERE s.subname = $1
          AND s.subdbid = (SELECT oid FROM pg_database WHERE datname = current_database())`,
      [this.name],
    );
    const [row] = rows;
    return (
      row !== undefined &&
      Number(row.total) >= tables &&
      row.total === row.ready
    );
  }

  private async pendingBytes(source: DataSource): Promise<number> {
    const rows: { pending: string | null }[] = await source.query(
      `SELECT pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)::text AS pending
         FROM pg_replication_slots WHERE slot_name = $1`,
      [this.name],
    );
    return Number(rows[0]?.pending ?? Number.POSITIVE_INFINITY);
  }

  /** @throws ShardMoveError `ShardMoveTimeout` if `done` is still false after `timeoutMs`. */
  private async poll(
    timeoutMs: number,
    done: () => Promise<boolean>,
  ): Promise<void> {
    const endsAt = this.clock.now().getTime() + timeoutMs;
    while (!(await done())) {
      if (this.clock.now().getTime() >= endsAt) {
        throw new ShardMoveError(
          ServiceErrorCode.ShardMoveTimeout,
          'The shard copy did not reach the source in time',
        );
      }
      await new Promise<void>((resolve) => {
        TimerScheduler.arm(ShardReplication.POLL_MS, resolve);
      });
    }
  }

  /**
   * Connection string to the source as the target server sees it, with the password `DatabaseTokenProvider` gives
   * for the primary of the source: the `DataSource` holds a callback, not the text.
   */
  private async connectionOf(source: DataSource): Promise<string> {
    const options = source.options as ConnectionFields & {
      readonly replication?: { readonly master: ConnectionFields };
    };
    const master = options.replication?.master ?? options;
    const password =
      master.host === undefined ||
      master.port === undefined ||
      master.username === undefined
        ? undefined
        : await this.tokens.token({
            host: master.host,
            port: master.port,
            user: master.username,
          });
    const parts: readonly (readonly [string, string | number | undefined])[] = [
      ['host', this.options.sourceHost ?? master.host],
      ['port', this.options.sourcePort ?? master.port],
      ['dbname', master.database],
      ['user', master.username],
      ['password', password],
    ];
    return parts
      .filter(([, value]) => value !== undefined)
      .map(
        ([key, value]) => `${key}='${String(value).replace(/['\\]/g, '\\$&')}'`,
      )
      .join(' ');
  }

  private async literal(
    dataSource: DataSource,
    value: string,
  ): Promise<string> {
    const rows: { literal: string }[] = await dataSource.query(
      'SELECT quote_literal($1::text) AS literal',
      [value],
    );
    return rows[0]?.literal ?? "''";
  }

  private static async count(
    side: DataSource,
    table: string,
  ): Promise<number | null> {
    const rows: { count: string }[] = await side.query(
      `SELECT count(*)::text AS count FROM ${ShardReplication.quote(table)}`,
    );
    return rows[0] === undefined ? null : Number(rows[0].count);
  }
}
