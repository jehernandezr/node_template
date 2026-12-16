import { platformShardMigrations } from '@platform/adapters-postgres';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { MergedTenantMoveManifest } from '@platform/tenant-move';
import {
  RehearsalShard,
  TenantMoveRehearsal,
} from '@platform/tenant-move/test-utils';
import { identityService } from '../identity.service.ts';
import { TenantMovesModule } from '../modules/tenant-moves/tenant-moves.module.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('identity tenant move over its migrations', () => {
  jest.setTimeout(300_000);
  const rehearsal = new TenantMoveRehearsal({
    manifest: new MergedTenantMoveManifest(TenantMovesModule.manifests),
    shardMigrations: [
      ...platformShardMigrations,
      ...identityService.migrations.shard.migrations,
    ],
    batchSize: 1,
    fixedColumns: {
      customer_grants: { group_id: () => null, permission: () => null },
    },
  });

  rehearsal.describeServiceMove({
    afterMove: async (report) => {
      await expect(
        rehearsal.values(
          RehearsalShard.B,
          'tenants',
          'region',
          report.tenantId,
        ),
      ).resolves.toEqual([
        TenantMoveRehearsal.REGIONS[RehearsalShard.B],
        TenantMoveRehearsal.REGIONS[RehearsalShard.B],
      ]);
    },
  });
});
