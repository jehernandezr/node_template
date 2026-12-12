import { TenantMoveManifest } from './tenant-move-manifest.ts';
import { TenantMoveSelectorKind } from './tenant-move-selector-kind.enum.ts';
import type { TenantMoveTable } from './tenant-move-table.ts';

/**
 * The platform tables with tenant data that live on every shard of every service and travel with the tenant:
 * - `idempotency_keys`: a retry with the same key after the switch answers what was stored instead of repeating
 *   the effects on the target;
 * - `processed_messages`: a message the source already processed that arrives again after the switch is recognized
 *   as a duplicate on the target;
 *
 * `outbox` and `audit_log` stay on the source on purpose.
 */
export class PlatformTenantMoveManifest extends TenantMoveManifest {
  override tables(): readonly TenantMoveTable[] {
    return [
      {
        table: 'idempotency_keys',
        selector: {
          kind: TenantMoveSelectorKind.TenantColumn,
          column: 'tenant_id',
        },
      },
      {
        table: 'processed_messages',
        selector: {
          kind: TenantMoveSelectorKind.TenantColumn,
          column: 'tenant_id',
        },
      },
    ];
  }
}
