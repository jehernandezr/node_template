import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { filesService } from '../files.service.ts';
import { FilesModule } from '../modules/files/files.module.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('files tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: FilesModule.tenantMoveManifest,
    shardMigrations: [
      ...platformShardMigrations,
      ...filesService.migrations.shard.migrations,
    ],
    batchSize: 1,
  });

  rehearsal.describeServiceMove({ rowsPerTable: 2, inserts: false });
});
