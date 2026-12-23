import { LedgerTables } from '@platform/adapters-postgres';
import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/**
 * The invoices shard tables that travel with a tenant: its invoices, their lines, its numbering sequences and the
 * tables of its book.
 */
export class InvoicesTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'invoices',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'invoice_lines',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'invoice_sequences',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    ...LedgerTables.tables.map((table) => ({
      table,
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn as const,
        column: 'tenant_id',
      },
    })),
  ];

  override tables(): readonly TenantMoveTable[] {
    return InvoicesTenantMoveManifest.TABLES;
  }
}
