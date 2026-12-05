import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The devices shard tables that travel with a tenant: the devices of its users, through `users`. */
export class DevicesTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'devices',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return DevicesTenantMoveManifest.TABLES;
  }
}
