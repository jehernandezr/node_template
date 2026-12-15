import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { MergedTenantMoveManifest } from '@platform/tenant-move';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { ProjectionsModule } from '../modules/projections/projections.module.ts';
import { RunsModule } from '../modules/runs/runs.module.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('reports tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: new MergedTenantMoveManifest([
      RunsModule.tenantMoveManifest,
      ProjectionsModule.tenantMoveManifest,
    ]),
    shardMigrations: [
      ...platformShardMigrations,
      ...RunsModule.shardMigrations,
      ...ProjectionsModule.shardMigrations,
    ],
    batchSize: 1,
  });

  rehearsal.describeServiceMove();
});
