import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/** The payments shard table that travels with a tenant: its payment attempts. */
export class PaymentsTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    {
      table: 'payment_attempts',
      selector: {
        kind: TenantMoveSelectorKind.TenantColumn,
        column: 'tenant_id',
      },
    },
  ];

  override tables(): readonly TenantMoveTable[] {
    return PaymentsTenantMoveManifest.TABLES;
  }
}
