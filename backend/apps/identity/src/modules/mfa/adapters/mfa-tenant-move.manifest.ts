import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The mfa shard tables that travel with a tenant: the MFA factors, recovery codes and recoveries of its users, through `users`. */
export class MfaTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'totp_factors',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'id',
        parentColumn: 'id',
      },
    },
    {
      table: 'recovery_codes',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
    {
      table: 'mfa_recoveries',
      selector: {
        kind: TenantMoveSelectorKind.ViaParent,
        parent: 'users',
        column: 'user_id',
        parentColumn: 'id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return MfaTenantMoveManifest.TABLES;
  }
}
