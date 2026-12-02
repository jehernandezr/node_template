import type { ProbeDatabase } from './probe-database.js';

/**
 * Walks the tables of a migrated shard and lists those with a `tenant_id` column that have neither forced row
 * security with a policy nor an entry in the exempt list of ADR 0029. Partitions are left out: the policy of their
 * parent table applies to every query through it.
 */
export class TenantIsolationCoverage {
  /**
   * Platform tables read before a tenant is known or across tenants by design, `audit_log`, which only the audit trigger
   * writes and no service query reads, and the `saga` tables until the contract release turns their row security on.
   */
  static readonly EXEMPT: readonly string[] = [
    'public.audit_log',
    'public.outbox',
    'public.idempotency_keys',
    'public.processed_messages',
    'public.tenant_write_fences',
    'public.tenant_move_checkpoints',
    'saga.instances',
  ];

  private static readonly UNCOVERED = `SELECT n.nspname || '.' || c.relname AS "table"
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
    WHERE c.relkind IN ('r', 'p')
      AND NOT c.relispartition
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND NOT (c.relrowsecurity AND c.relforcerowsecurity AND EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))
    ORDER BY 1`;

  /**
   * Lists the tables of the shard that carry tenant rows without row security or an exemption.
   * @param shard Migrated shard, read with a superuser connection.
   * @param serviceExempt Tables of the service that hold the rows of one key across tenants by design.
   * @returns The qualified names of the uncovered tables, sorted.
   */
  async gaps(
    shard: ProbeDatabase,
    serviceExempt: readonly string[] = [],
  ): Promise<readonly string[]> {
    const rows = await shard.rows<{ table: string }>(
      TenantIsolationCoverage.UNCOVERED,
    );
    const exempt = [...TenantIsolationCoverage.EXEMPT, ...serviceExempt];
    return rows
      .map(({ table }) => table)
      .filter((table) => !exempt.includes(table));
  }
}
