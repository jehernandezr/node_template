import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/**
 * The files shard tables that travel with a tenant: its file records. The bytes
 * stay in the region's bucket under the tenant prefix, so a move between shards
 * of one region does not touch them.
 */
export class FilesTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'files',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return FilesTenantMoveManifest.TABLES;
  }
}
