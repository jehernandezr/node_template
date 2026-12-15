import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { MergedTenantMoveManifest } from '@platform/tenant-move';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { DispatchModule } from '../modules/dispatch/dispatch.module.ts';
import { InboxModule } from '../modules/inbox/inbox.module.ts';
import { PreferencesModule } from '../modules/preferences/preferences.module.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable(
  'notifications tenant move over its migrations',
  () => {
    jest.setTimeout(300_000);
    const rehearsal = new TenantMoveRehearsal({
      manifest: new MergedTenantMoveManifest([
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
      ]),
      shardMigrations: [
        ...platformShardMigrations,
        ...PreferencesModule.shardMigrations,
        ...InboxModule.shardMigrations,
        ...DispatchModule.shardMigrations,
      ],
      batchSize: 1,
    });

    rehearsal.describeServiceMove();
  },
);
