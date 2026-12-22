import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { TenantMoveRehearsal } from '@platform/tenant-move/test-utils';
import { agreementsService } from '../agreements.service.ts';
import { AgreementsModule } from '../modules/agreements/agreements.module.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable(
  'agreements tenant move over its migrations',
  () => {
    jest.setTimeout(300_000);
    const rehearsal = new TenantMoveRehearsal({
      manifest: AgreementsModule.tenantMoveManifest,
      shardMigrations: [
        ...platformShardMigrations,
        ...agreementsService.migrations.shard.migrations,
      ],
      batchSize: 1,
    });

    rehearsal.describeServiceMove({ rowsPerTable: 2, inserts: false });
  },
);
