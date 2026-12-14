import type {
  EntityManager,
  EntityMetadata,
  EntityTarget,
  FindOptionsWhere,
  ObjectLiteral,
  QueryDeepPartialEntity,
} from 'typeorm';
import { PartitionInterval } from './enums.ts';
import { PersistenceError } from './errors/persistence-error.ts';

/** Property names of an entity, as the options of `EntityQueries` take them. */
type PropertyOf<T> = keyof T & string;

/** A stored instant older than this many milliseconds, measured with the database clock. */
export class OlderThan {
  constructor(readonly ms: number) {}
}

/** A stored value that is not greater than this one. */
export class AtMost {
  constructor(readonly value: unknown) {}
}

/**
 * A PostgreSQL advisory lock: one numeric key, or a key inside a numeric space, one space per kind of resource. A text
 * key is hashed by PostgreSQL.
 */
export class AdvisoryLock {
  private constructor(readonly keys: readonly (number | string)[]) {}

  /**
   * A lock on one numeric key.
   * @param key Lock key.
   * @returns The lock.
   */
  static of(key: number): AdvisoryLock {
    return new AdvisoryLock([key]);
  }

  /**
   * A lock on a key inside a space.
   * @param space Number of the space.
   * @param key Resource key: a number, or a text hashed by PostgreSQL.
   * @returns The lock.
   */
  static inSpace(space: number, key: number | string): AdvisoryLock {
    return new AdvisoryLock([space, key]);
  }

  /**
   * The arguments of the advisory lock functions, as placeholders over `keys`.
   * @returns The SQL argument list.
   */
  arguments(): string {
    return this.keys
      .map((key, index) =>
        typeof key === 'string' ? `hashtext($${index + 1})` : `$${index + 1}`,
      )
      .join(', ');
  }
}

/** An array column that holds this value. */
export class ArrayHas {
  constructor(readonly value: unknown) {}
}

/**
 * A condition on a stored row: each property equals its value, is `null`, holds the value of an `ArrayHas`, is
 * `AtMost` a value or is `OlderThan` a span; all of them must hold.
 */
export type StoredRowCondition<T> = Readonly<
  Partial<Record<PropertyOf<T>, unknown>>
>;

/** Anything that runs a statement: a manager, a query runner or a data source. */
export interface Queryable {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

/** What `EntityQueries.upsert` does when the row already exists. */
export interface UpsertOptions<T> {
  /** Properties of the unique key that decides the conflict. */
  readonly conflict: readonly PropertyOf<T>[];
  /** Properties that take the value of the new row. */
  readonly overwrite?: readonly PropertyOf<T>[];
  /** Properties that add the new value to the stored one. */
  readonly accumulate?: readonly PropertyOf<T>[];
  /** Properties that keep the larger of the stored and the new value. */
  readonly greatest?: readonly PropertyOf<T>[];
  /** Properties that add a number to the stored value. */
  readonly increment?: Readonly<Partial<Record<PropertyOf<T>, number>>>;
  /** Properties that keep the stored value once it is set, and take the new one while it is `null`. */
  readonly keepFirst?: readonly PropertyOf<T>[];
  /**
   * Properties that change only when the new row advances `by` (a version or a progress) past the stored one:
   * `overwrite` takes the new value, `fill` takes it unless it is `null`.
   */
  readonly advanced?: {
    readonly by: PropertyOf<T>;
    readonly overwrite?: readonly PropertyOf<T>[];
    readonly fill?: readonly PropertyOf<T>[];
  };
  /** Properties that are set to `null`. */
  readonly clear?: readonly PropertyOf<T>[];
  /** Updates the stored row only when it matches one of these conditions; otherwise the statement changes nothing. */
  readonly when?: readonly StoredRowCondition<T>[];
  /** Properties the statement returns, keyed by property name. */
  readonly returning?: readonly PropertyOf<T>[];
}

/** What `EntityQueries.aggregate` groups and computes. */
export interface AggregateSpec<T> {
  /** Rows to aggregate. */
  readonly where?: StoredRowCondition<T>;
  /** An instant property inside a range of whole UTC days, both included (`YYYY-MM-DD`). */
  readonly during?: {
    readonly property: PropertyOf<T>;
    readonly from: string;
    readonly to: string;
  };
  /** Groups by the start of the period (`day`, `week`, `month`...) of an instant property, as `period` (`YYYY-MM-DD`). */
  readonly period?: {
    readonly property: PropertyOf<T>;
    readonly granularity: string;
  };
  /** Properties to group by, returned under their names. */
  readonly groupBy?: readonly PropertyOf<T>[];
  /** Counts under each alias the rows that match its condition; an empty condition counts every row. */
  readonly count?: Readonly<Record<string, StoredRowCondition<T>>>;
  /** Sums under each alias a numeric property. */
  readonly sum?: Readonly<Record<string, PropertyOf<T>>>;
  /** Takes under each alias the largest value of a property. */
  readonly max?: Readonly<Record<string, PropertyOf<T>>>;
}

/**
 * Our query layer over TypeORM: the statements its repository API and query builder cannot express, built from the
 * entity metadata. It is the only code outside migrations that composes SQL; repositories and adapters call it
 * instead of `query`.
 */
export class EntityQueries {
  /**
   * Inserts a row unless it collides with a unique key (`ON CONFLICT DO NOTHING`).
   * @param manager Manager of the transaction.
   * @param target Entity of the table.
   * @param values Row to insert.
   * @returns `true` when the row was inserted, `false` when one already held its key.
   */
  static async insertIfAbsent<T extends ObjectLiteral>(
    manager: EntityManager,
    target: EntityTarget<T>,
    values: QueryDeepPartialEntity<T>,
  ): Promise<boolean> {
    const primary = manager
      .getRepository(target)
      .metadata.primaryColumns.map((column) => column.propertyPath);
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(target)
      .values(values)
      .orIgnore()
      .returning(primary)
      .execute();
    return (result.raw as unknown[]).length > 0;
  }

  /**
   * Inserts a row or, when its unique key already exists, updates the stored row as the options say. The version
   * column, when the entity has one, goes up by one and the update date column takes the current time.
   * @param manager Manager of the transaction.
   * @param target Entity of the table.
   * @param values Row to insert.
   * @param options Conflict key, the changes to the stored row and the returned properties.
   * @returns The returned properties of the inserted or updated row; empty without `returning`.
   */
  static async upsert<T extends ObjectLiteral>(
    manager: EntityManager,
    target: EntityTarget<T>,
    values: QueryDeepPartialEntity<T>,
    options: UpsertOptions<T>,
  ): Promise<Record<string, unknown>[]> {
    const metadata = manager.getRepository(target).metadata;
    const escape = (name: string): string =>
      manager.connection.driver.escape(name);
    const column = (property: string): string =>
      escape(EntityQueries.columnOf(metadata, property));
    const table = escape(metadata.tableName);
    const [insert, parameters] = manager
      .createQueryBuilder()
      .insert()
      .into(target)
      .values(values)
      .updateEntity(false)
      .getQueryAndParameters();
    const sets = [
      ...(options.overwrite ?? []).map(
        (property) => `${column(property)} = EXCLUDED.${column(property)}`,
      ),
      ...(options.accumulate ?? []).map(
        (property) =>
          `${column(property)} = ${table}.${column(property)} + EXCLUDED.${column(property)}`,
      ),
      ...(options.greatest ?? []).map(
        (property) =>
          `${column(property)} = GREATEST(${table}.${column(property)}, EXCLUDED.${column(property)})`,
      ),
      ...Object.entries(options.increment ?? {}).map(([property, by]) => {
        parameters.push(by);
        return `${column(property)} = ${table}.${column(property)} + $${parameters.length}`;
      }),
      ...(options.keepFirst ?? []).map(
        (property) =>
          `${column(property)} = COALESCE(${table}.${column(property)}, EXCLUDED.${column(property)})`,
      ),
      ...EntityQueries.advancedSets(options.advanced, column, table),
      ...(options.clear ?? []).map((property) => `${column(property)} = NULL`),
      ...EntityQueries.bookkeeping(metadata, escape, table),
    ];
    const returning =
      options.returning === undefined || options.returning.length === 0
        ? ''
        : ` RETURNING ${options.returning
            .map((property) => `${column(property)} AS ${escape(property)}`)
            .join(', ')}`;
    const conditions = (options.when ?? []).map((condition) =>
      EntityQueries.conditionOf(
        condition,
        (property) => `${table}.${column(property)}`,
        parameters,
      ),
    );
    const when =
      conditions.length === 0
        ? ''
        : ` WHERE ${conditions.map((condition) => `(${condition})`).join(' OR ')}`;
    const conflict = options.conflict.map(column).join(', ');
    const rows: unknown = await manager.query(
      `${insert} ON CONFLICT (${conflict}) DO UPDATE SET ${sets.join(', ')}${when}${returning}`,
      parameters,
    );
    return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
  }

  /**
   * Groups the rows of a table and counts, sums or takes the largest value of each group, ordered by its keys.
   * @param manager Manager of the shard.
   * @param target Entity of the table.
   * @param spec Rows, groups and the values to compute.
   * @returns One row per group, with `period`, the grouped properties and the aliases; counts, sums and maxima of
   *   numeric columns come as text.
   */
  static async aggregate<T extends ObjectLiteral>(
    manager: EntityManager,
    target: EntityTarget<T>,
    spec: AggregateSpec<T>,
  ): Promise<Record<string, unknown>[]> {
    const metadata = manager.getRepository(target).metadata;
    const escape = (name: string): string =>
      manager.connection.driver.escape(name);
    const column = (property: string): string =>
      escape(EntityQueries.columnOf(metadata, property));
    const parameters: unknown[] = [];
    const keys: string[] = [];
    if (spec.period !== undefined) {
      parameters.push(spec.period.granularity);
      keys.push(
        `to_char(date_trunc($${parameters.length}, ${column(spec.period.property)} AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS ${escape('period')}`,
      );
    }
    keys.push(
      ...(spec.groupBy ?? []).map(
        (property) => `${column(property)} AS ${escape(property)}`,
      ),
    );
    const values = [
      ...Object.entries(spec.count ?? {}).map(([alias, condition]) => {
        const filter = EntityQueries.conditionOf(condition, column, parameters);
        return `count(*)${filter === '' ? '' : ` FILTER (WHERE ${filter})`} AS ${escape(alias)}`;
      }),
      ...Object.entries(spec.sum ?? {}).map(
        ([alias, property]) => `sum(${column(property)}) AS ${escape(alias)}`,
      ),
      ...Object.entries(spec.max ?? {}).map(
        ([alias, property]) => `max(${column(property)}) AS ${escape(alias)}`,
      ),
    ];
    const filters = [
      EntityQueries.conditionOf(spec.where ?? {}, column, parameters),
    ];
    if (spec.during !== undefined) {
      const at = column(spec.during.property);
      parameters.push(spec.during.from, spec.during.to);
      filters.push(
        `${at} >= $${parameters.length - 1}::date AND ${at} < $${parameters.length}::date + 1`,
      );
    }
    const where = filters.filter((filter) => filter !== '').join(' AND ');
    const positions = keys.map((_, index) => index + 1).join(', ');
    const grouping =
      keys.length === 0 ? '' : ` GROUP BY ${positions} ORDER BY ${positions}`;
    return manager.query(
      `SELECT ${[...keys, ...values].join(', ')} FROM ${escape(metadata.tableName)}${where === '' ? '' : ` WHERE ${where}`}${grouping}`,
      parameters,
    );
  }

  /**
   * Updates rows without touching their version or update date, for a field that is not part of the entity's state,
   * such as a last-used instant: an optimistic writer of the same row keeps its version.
   * @param manager Manager of the transaction.
   * @param target Entity of the table.
   * @param where Rows to update; an array matches any of its conditions.
   * @param values New values.
   * @returns The number of updated rows.
   */
  static async updateQuietly<T extends ObjectLiteral>(
    manager: EntityManager,
    target: EntityTarget<T>,
    where: FindOptionsWhere<T> | FindOptionsWhere<T>[],
    values: QueryDeepPartialEntity<T>,
  ): Promise<number> {
    const metadata = manager.getRepository(target).metadata;
    const unchanged: Record<string, () => string> = {};
    for (const column of [metadata.versionColumn, metadata.updateDateColumn]) {
      if (column !== undefined) {
        const name = manager.connection.driver.escape(column.databaseName);
        unchanged[column.propertyName] = () => name;
      }
    }
    const result = await manager
      .createQueryBuilder()
      .update(target)
      .set({ ...values, ...unchanged } as QueryDeepPartialEntity<T>)
      .where(where)
      .execute();
    return result.affected ?? 0;
  }

  /**
   * Checks that the database answers.
   * @param target Data source, manager or runner to ask.
   */
  static async ping(target: Queryable): Promise<void> {
    await target.query('SELECT 1');
  }

  /**
   * Sets a setting for the rest of the open transaction (`set_config(name, value, true)`).
   * @param target Manager or runner of the transaction.
   * @param name Setting name.
   * @param value Its value.
   */
  static async setLocal(
    target: Queryable,
    name: string,
    value: string,
  ): Promise<void> {
    await target.query('SELECT set_config($1, $2, true)', [name, value]);
  }

  /**
   * Makes the open transaction read only.
   * @param target Manager or runner of the transaction.
   */
  static async readOnly(target: Queryable): Promise<void> {
    await target.query('SET TRANSACTION READ ONLY');
  }

  /**
   * Takes an advisory lock, waiting for it. A session lock lasts until `unlock` releases it in the same session; a
   * transaction lock, until the transaction ends.
   * @param target Runner that holds the session, or manager of the transaction.
   * @param lock Lock to take.
   * @param mode Whether it is shared and whether it lasts for the transaction; exclusive and per session by default.
   */
  static async lock(
    target: Queryable,
    lock: AdvisoryLock,
    mode: { readonly shared?: boolean; readonly transaction?: boolean } = {},
  ): Promise<void> {
    const scope = mode.transaction === true ? '_xact' : '';
    const kind = mode.shared === true ? '_shared' : '';
    await target.query(
      `SELECT pg_advisory${scope}_lock${kind}(${lock.arguments()})`,
      [...lock.keys],
    );
  }

  /**
   * Releases a session lock that `lock` took in the same session.
   * @param target Runner that holds the session.
   * @param lock Lock to release.
   * @param mode Whether it was taken shared.
   */
  static async unlock(
    target: Queryable,
    lock: AdvisoryLock,
    mode: { readonly shared?: boolean } = {},
  ): Promise<void> {
    const kind = mode.shared === true ? '_shared' : '';
    await target.query(
      `SELECT pg_advisory_unlock${kind}(${lock.arguments()})`,
      [...lock.keys],
    );
  }

  /**
   * Creates the partitions of a partitioned table up to some intervals ahead, through `platform_ensure_partitions`,
   * which runs as the table owner.
   * @param manager Manager of the shard.
   * @param table Partitioned table.
   * @param interval Interval of each partition.
   * @param ahead Intervals ahead that must exist.
   */
  static async ensurePartitions(
    manager: EntityManager,
    table: string,
    interval: PartitionInterval,
    ahead: number,
  ): Promise<void> {
    await manager.query('SELECT platform_ensure_partitions($1, $2, $3)', [
      table,
      interval,
      ahead,
    ]);
  }

  /**
   * The partitions of a partitioned table.
   * @param manager Manager of the shard.
   * @param table Partitioned table.
   * @returns Their names.
   */
  static async partitionsOf(
    manager: EntityManager,
    table: string,
  ): Promise<string[]> {
    const rows: { name: string }[] = await manager.query(
      'SELECT c.relname AS name FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid JOIN pg_class p ON p.oid = i.inhparent WHERE p.relname = $1',
      [table],
    );
    return rows.map((row) => row.name);
  }

  /**
   * Drops a partition through `platform_drop_partition`, which runs as the table owner.
   * @param manager Manager of the shard.
   * @param table Partitioned table.
   * @param partition Partition to drop.
   */
  static async dropPartition(
    manager: EntityManager,
    table: string,
    partition: string,
  ): Promise<void> {
    await manager.query('SELECT platform_drop_partition($1, $2)', [
      table,
      partition,
    ]);
  }

  private static columnOf(metadata: EntityMetadata, property: string): string {
    const column = metadata.findColumnWithPropertyPath(property);
    if (column === undefined) {
      throw PersistenceError.invalidConfiguration(
        property,
        `a property of ${metadata.name} mapped to a column`,
      );
    }
    return column.databaseName;
  }

  private static conditionOf(
    condition: Readonly<Record<string, unknown>>,
    column: (property: string) => string,
    parameters: unknown[],
  ): string {
    return Object.entries(condition)
      .map(([property, value]) => {
        const stored = column(property);
        if (value === null) {
          return `${stored} IS NULL`;
        }
        if (value instanceof OlderThan) {
          parameters.push(value.ms);
          return `${stored} < now() - make_interval(secs => $${parameters.length}::double precision / 1000)`;
        }
        if (value instanceof AtMost) {
          parameters.push(value.value);
          return `${stored} <= $${parameters.length}`;
        }
        if (value instanceof ArrayHas) {
          parameters.push(value.value);
          return `$${parameters.length} = ANY(${stored})`;
        }
        parameters.push(value);
        return `${stored} = $${parameters.length}`;
      })
      .join(' AND ');
  }

  private static advancedSets<T>(
    advanced: UpsertOptions<T>['advanced'],
    column: (property: string) => string,
    table: string,
  ): string[] {
    if (advanced === undefined) {
      return [];
    }
    const by = column(advanced.by);
    const when = `EXCLUDED.${by} > ${table}.${by}`;
    return [
      ...(advanced.overwrite ?? []).map(
        (property) =>
          `${column(property)} = CASE WHEN ${when} THEN EXCLUDED.${column(property)} ELSE ${table}.${column(property)} END`,
      ),
      ...(advanced.fill ?? []).map(
        (property) =>
          `${column(property)} = CASE WHEN ${when} THEN COALESCE(EXCLUDED.${column(property)}, ${table}.${column(property)}) ELSE ${table}.${column(property)} END`,
      ),
    ];
  }

  private static bookkeeping(
    metadata: EntityMetadata,
    escape: (name: string) => string,
    table: string,
  ): string[] {
    const sets: string[] = [];
    if (metadata.versionColumn !== undefined) {
      const version = escape(metadata.versionColumn.databaseName);
      sets.push(`${version} = ${table}.${version} + 1`);
    }
    if (metadata.updateDateColumn !== undefined) {
      sets.push(`${escape(metadata.updateDateColumn.databaseName)} = now()`);
    }
    return sets;
  }
}
