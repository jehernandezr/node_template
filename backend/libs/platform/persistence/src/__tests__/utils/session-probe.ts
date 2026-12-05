/** Where a statement ran: its database, which is the logical shard, and the tenant its session set. */
export interface SessionProbe {
  readonly database: string;
  readonly tenant: string;
}

/** The query that reads a `SessionProbe` inside a transaction. */
export const SESSION_PROBE_SQL =
  "SELECT current_database() AS database, current_setting('app.tenant_id', true) AS tenant";
