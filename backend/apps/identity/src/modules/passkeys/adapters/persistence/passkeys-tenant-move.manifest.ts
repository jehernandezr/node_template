import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The passkeys shard tables that travel with a tenant: the passkeys of its users, through `users`. */
export class PasskeysTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'passkeys',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return PasskeysTenantMoveManifest.TABLES;
  }
}
