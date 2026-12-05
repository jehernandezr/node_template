import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The inbox notifications that travel with a tenant: those of the users whose home tenant it is. */
export class InboxTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'notifications',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'home_tenant_id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return InboxTenantMoveManifest.TABLES;
  }
}
