import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { taskModuleShardMigrations as tasksShardMigrations } from '../migrations/index.ts';
import { TasksTenantMoveManifest } from '../tasks-tenant-move.manifest.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('tasks tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: new TasksTenantMoveManifest(),
    shardMigrations: [...platformShardMigrations, ...tasksShardMigrations],
    extensions: ['vector'],
    batchSize: 1,
  });

  rehearsal.describeServiceMove();
});
