import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { MergedTenantMoveManifest } from '@platform/tenant-move';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { billingService } from '../billing.service.ts';
import { InvoicesModule } from '../modules/invoices/invoices.module.ts';
import { PaymentsModule } from '../modules/payments/payments.module.ts';
import { SubscriptionsModule } from '../modules/subscriptions/subscriptions.module.ts';
import { UsageModule } from '../modules/usage/usage.module.ts';

/** One row per table: the subscription and the sequences are unique per tenant. */
const ROWS_PER_TABLE = 1;

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('billing tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: new MergedTenantMoveManifest([
      SubscriptionsModule.tenantMoveManifest,
      UsageModule.tenantMoveManifest,
      InvoicesModule.tenantMoveManifest,
      PaymentsModule.tenantMoveManifest,
    ]),
    shardMigrations: [
      ...platformShardMigrations,
      ...billingService.migrations.shard.migrations,
    ],
    batchSize: 1,
  });

  rehearsal.describeServiceMove({
    rowsPerTable: ROWS_PER_TABLE,
    inserts: false,
  });
});
