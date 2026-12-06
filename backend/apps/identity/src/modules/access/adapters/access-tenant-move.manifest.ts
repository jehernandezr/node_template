import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The access shard tables that travel with a tenant: the tenant list and platform roles of its users, through `users`, and the roles, groups, members and access version of the tenant. */
export class AccessTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'user_tenants',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
    {
      table: 'platform_role_assignments',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
    {
      table: 'roles',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'groups',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'tenant_members',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'tenant_access_versions',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return AccessTenantMoveManifest.TABLES;
  }
}
