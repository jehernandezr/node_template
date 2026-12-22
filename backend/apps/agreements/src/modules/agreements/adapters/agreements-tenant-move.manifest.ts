import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/**
 * The acceptances that travel with a tenant: those it signed, and the acceptances and codes of the people whose home tenant it is.
 */
export class AgreementsTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'tenant_acceptances',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
    {
      table: 'user_acceptances',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'home_tenant_id',
      },
    },
    {
      table: 'acceptance_codes',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'home_tenant_id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return AgreementsTenantMoveManifest.TABLES;
  }
}
