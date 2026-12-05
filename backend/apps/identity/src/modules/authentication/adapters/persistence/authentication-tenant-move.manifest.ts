import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The authentication shard tables that travel with a tenant: the sign-in attempts of its users, through `users`. */
export class AuthenticationTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'login_attempts',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return AuthenticationTenantMoveManifest.TABLES;
  }
}
