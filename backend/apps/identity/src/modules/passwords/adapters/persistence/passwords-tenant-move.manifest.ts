import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The passwords shard tables that travel with a tenant: the password credentials and resets of its users, through `users`. */
export class PasswordsTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'password_credentials',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'id',
        parentColumn: 'id',
      },
    },
    {
      table: 'password_resets',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return PasswordsTenantMoveManifest.TABLES;
  }
}
