import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The tenants shard tables that travel with a tenant: the tenant itself, with its region. */
export class TenantsTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'tenants',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
      regionColumn: 'region',
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return TenantsTenantMoveManifest.TABLES;
  }
}
