import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { ShardDataSources } from '@platform/persistence';
import {
  DirectoryStore,
  DirectoryWriter,
  ShardRouter,
} from '@platform/sharding';
import {
  TenantMoveConfig,
  type TenantMoveSettings,
} from '../config/tenant-move.config.ts';
import { ManifestTenantDataPresence } from '../directory/manifest-tenant-data-presence.ts';
import { MergedTenantMoveManifest } from '../manifest/merged-tenant-move-manifest.ts';
import { TenantDataPresence } from '../directory/tenant-data-presence.ts';
import { TenantDirectoryEntries } from '../directory/tenant-directory-entries.ts';
import { TenantShardGroups } from '../directory/tenant-shard-groups.ts';
import { TenantMoveTargets } from '../targets/tenant-move-targets.ts';
import type { TenantDirectoryFeatureOptions } from './tenant-directory-feature-options.ts';
import { TenantDirectoryCallsFactory } from './tenant-directory-calls.factory.ts';

/**
 * Registers the calls identity uses to place a tenant in a service's shard directory. Requires
 * the platform sharding (`ShardRouter`, `DirectoryStore` and `DirectoryWriter`) and `ShardDataSources` in the context,
 * which the `@platform/service` runtime mounts as globals.
 */
@Module({})
export class TenantDirectoryModule {
  /**
   * Registers the directory calls of a service.
   * @param options Contracts and shard groups.
   * @returns The module.
   */
  static forFeature(options: TenantDirectoryFeatureOptions): DynamicModule {
    const calls = TenantDirectoryCallsFactory.create(options.calls);
    return {
      module: TenantDirectoryModule,
      imports: [ConfigModule.forFeature(TenantMoveConfig)],
      providers: [
        {
          provide: TenantShardGroups,
          useFactory: (settings: TenantMoveSettings) =>
            new TenantShardGroups(
              options.service,
              new TenantMoveTargets(settings.TENANT_MOVE_TARGETS),
            ),
          inject: [TenantMoveConfig.token],
        },
        {
          provide: TenantDataPresence,
          useFactory: (directory: DirectoryStore, sources: ShardDataSources) =>
            new ManifestTenantDataPresence(
              new MergedTenantMoveManifest(options.manifests),
              directory,
              sources,
            ),
          inject: [DirectoryStore, ShardDataSources],
        },
        {
          provide: TenantDirectoryEntries,
          useFactory: (
            writer: DirectoryWriter,
            directory: DirectoryStore,
            router: ShardRouter,
            groups: TenantShardGroups,
            presence: TenantDataPresence,
          ) =>
            new TenantDirectoryEntries(
              writer,
              directory,
              router,
              groups,
              presence,
            ),
          inject: [
            DirectoryWriter,
            DirectoryStore,
            ShardRouter,
            TenantShardGroups,
            TenantDataPresence,
          ],
        },
        {
          provide: calls,
          useFactory: (entries: TenantDirectoryEntries) => new calls(entries),
          inject: [TenantDirectoryEntries],
        },
      ],
    };
  }
}
