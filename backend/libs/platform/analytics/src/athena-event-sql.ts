import { AnalyticsError } from './errors/analytics-error.ts';
import { EventBatches } from './event-batches.ts';
import type { EventCount, EventCountQuery } from './event-count-query.ts';

const TABLE = /^[a-z][a-z0-9_]{0,127}$/;

/** A query for Athena: the SQL with `?` placeholders and their values as SQL literals, in order. */
export interface AthenaStatement {
  readonly sql: string;
  readonly parameters: readonly string[];
}

/**
 * The SQL of the analytical queries over the event table that the `event-analytics` Terraform module declares: one
 * JSON line per event, partitioned by `name` and `dt` with projection, so a query only reads the days it asks for.
 * Values travel as execution parameters, never inside the SQL.
 */
export class AthenaEventSql {
  /**
   * Builds the Athena statement that answers an event count, reading only the partitions of its days.
   * @param query The query, already checked.
   * @param table Name of the event table.
   * @returns The statement.
   */
  static count(query: EventCountQuery, table: string): AthenaStatement {
    EventBatches.checkQuery(query);
    if (!TABLE.test(table)) {
      throw AnalyticsError.invalidQuery(`table name ${table} is not valid`);
    }
    const lastDay = new Date(query.to.getTime() - 1).toISOString().slice(0, 10);
    const group =
      query.groupBy === null
        ? 'CAST(NULL AS varchar)'
        : 'element_at(attributes, ?)';
    const sql = [
      `SELECT date_trunc('${query.interval}', from_iso8601_timestamp(occurred_at)) AS bucket, ${group} AS grp, count(*) AS n`,
      `FROM "${table}"`,
      'WHERE name = ? AND dt BETWEEN ? AND ? AND tenant_id = ? AND occurred_at >= ? AND occurred_at < ?',
      'GROUP BY 1, 2 ORDER BY 1, 2',
    ].join(' ');
    const values = [
      ...(query.groupBy === null ? [] : [query.groupBy]),
      query.name,
      query.from.toISOString().slice(0, 10),
      lastDay,
      query.tenantId,
      query.from.toISOString(),
      query.to.toISOString(),
    ];
    return {
      sql,
      parameters: values.map((value) => AthenaEventSql.literal(value)),
    };
  }

  /**
   * Reads a result row of `count`.
   * @param bucket Text of the bucket column, a UTC timestamp such as `2025-01-01 00:00:00.000`.
   * @param group Text of the group column, absent for `NULL`.
   * @param count Text of the count column.
   * @returns The row.
   */
  static countRow(
    bucket: string,
    group: string | undefined,
    count: string,
  ): EventCount {
    return {
      bucket: new Date(`${bucket.replace(' ', 'T')}Z`),
      group: group ?? null,
      count: Number(count),
    };
  }

  private static literal(value: string): string {
    return `'${value.replaceAll("'", "''")}'`;
  }
}
