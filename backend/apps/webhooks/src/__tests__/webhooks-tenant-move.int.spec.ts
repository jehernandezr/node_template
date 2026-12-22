import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { EndpointsModule } from '../modules/endpoints/endpoints.module.ts';
import { webhooksService } from '../webhooks.service.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('webhooks tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: EndpointsModule.tenantMoveManifest,
    shardMigrations: [
      ...platformShardMigrations,
      ...webhooksService.migrations.shard.migrations,
    ],
    batchSize: 1,
  });

  rehearsal.describeServiceMove({ rowsPerTable: 2, inserts: false });
});
