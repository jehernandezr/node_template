import {
  TenantMoveManifest,
  TenantMoveSelectorKind,
  type TenantMoveTable,
} from '@platform/tenant-move';

/**
 * The customers shard tables that travel with a tenant: the accounts of its business's customers, their provider
 * accounts and its access rules
 * for them, parents before the rows that reference them.
 */
export class CustomersTenantMoveManifest extends TenantMoveManifest {
  private static readonly TABLES: readonly TenantMoveTable[] = [
    'customer_accounts',
    'customer_social_identities',
    'customer_permissions',
    'customer_rule_sets',
    'customer_groups',
    'customer_group_members',
    'customer_grants',
  ].map((table) => ({
    table,
    selector: {
      kind: TenantMoveSelectorKind.TenantColumn,
      column: 'tenant_id',
    },
  }));

  override tables(): readonly TenantMoveTable[] {
    return CustomersTenantMoveManifest.TABLES;
  }
}
