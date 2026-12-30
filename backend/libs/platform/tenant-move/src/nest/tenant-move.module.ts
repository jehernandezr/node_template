import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { Clock } from '@platform/kernel';
import {
  DatabaseTokenProvider,
  ShardDataSources,
  ShardLister,
  TenantWriteFence,
} from '@platform/persistence';
import {
  DirectoryStore,
  PlacementTransition,
  ShardRouter,
  TenantWriteGate,
} from '@platform/sharding';
import { TenantMoveFence } from '../application/tenant-move-fence.ts';
import { TenantMoveListener } from '../application/tenant-move-listener.ts';
import { ShardTenantMoveFence } from '../fence/shard-tenant-move-fence.ts';
import { PooledShardConnections } from '../transfer/typeorm/pooled-shard-connections.ts';
import { ShardConnections } from '../transfer/typeorm/shard-connections.ts';
import { TenantMoveShards } from '../application/tenant-move-shards.ts';
import { TenantMoves } from '../application/tenant-moves.ts';
import {
  TenantMoveConfig,
  type TenantMoveSettings,
} from '../config/tenant-move.config.ts';
import { MergedTenantMoveManifest } from '../manifest/merged-tenant-move-manifest.ts';
import { TenantMoveManifest } from '../manifest/tenant-move-manifest.ts';
import { TenantMoveTargets } from '../targets/tenant-move-targets.ts';
import { TenantDataTransfer } from '../transfer/tenant-data-transfer.ts';
import { TenantDataTransferSelector } from '../transfer/tenant-data-transfer-selector.ts';
import { TenantMoveRpcsFactory } from './tenant-move-rpcs.factory.ts';
import type { ModuleMetadata, Type } from '@nestjs/common';
import type { TenantMoveRpcs } from '@contracts/platform';

/** What each service passes to `TenantMoveModule.forFeature`. */
export interface TenantMoveFeatureOptions {
  /** The move RPCs of its contract, those from `defineTenantMoveRpcs`. */
  readonly rpcs: TenantMoveRpcs;
  /** The manifest of each module of the service, in copy order: a module's parents come before its children. */
  readonly manifests: readonly TenantMoveManifest[];
  /**
   * What the service also does when switching directory or canceling. Instantiated in the module with what
   * `imports` and the global modules export.
   */
  readonly listener?: Type<TenantMoveListener>;
  /** The service modules whose exports the listener injects. */
  readonly imports?: ModuleMetadata['imports'];
}

/**
 * Registers the move RPCs of a service over its manifest. Requires the platform persistence and
 * sharding (`ShardRouter`, `DirectoryStore`, `TenantWriteGate`, `PlacementTransition`,
 * `ShardDataSources`, `ShardLister`, `TenantWriteFence` and `DatabaseTokenProvider`) in the context, which the `@platform/service` runtime mounts as globals.
 */
@Module({})
export class TenantMoveModule {
  /**
   * Registers the move steps of the service over its manifest and exposes its move RPCs.
   * @param options The contract calls, the manifest of each module, the optional listener and, in `imports`, the
   *   service modules whose exports the listener injects.
   * @returns The module.
   */
  static forFeature(options: TenantMoveFeatureOptions): DynamicModule {
    const calls = TenantMoveRpcsFactory.create(options.rpcs);
    return {
      module: TenantMoveModule,
      imports: [
        ConfigModule.forFeature(TenantMoveConfig),
        ...(options.imports ?? []),
      ],
      providers: [
        {
          provide: TenantMoveManifest,
          useValue: new MergedTenantMoveManifest(options.manifests),
        },
        {
          provide: ShardConnections,
          useFactory: (sources: ShardDataSources) =>
            new PooledShardConnections(sources),
          inject: [ShardDataSources],
        },
        {
          provide: TenantMoveFence,
          useFactory: (
            fence: TenantWriteFence,
            connections: ShardConnections,
          ) => new ShardTenantMoveFence(fence, connections),
          inject: [TenantWriteFence, ShardConnections],
        },
        ...TenantMoveModule.listenerProviders(options),
        {
          provide: TenantDataTransfer,
          useFactory: (
            settings: TenantMoveSettings,
            manifest: TenantMoveManifest,
            connections: ShardConnections,
            tokens: DatabaseTokenProvider,
            clock: Clock,
          ) =>
            new TenantDataTransferSelector(connections, tokens, clock).select(
              settings,
              manifest,
            ),
          inject: [
            TenantMoveConfig.token,
            TenantMoveManifest,
            ShardConnections,
            DatabaseTokenProvider,
            Clock,
          ],
        },
        {
          provide: TenantMoveShards,
          useFactory: (
            router: ShardRouter,
            directory: DirectoryStore,
            settings: TenantMoveSettings,
          ) =>
            new TenantMoveShards(
              router,
              directory,
              new TenantMoveTargets(settings.TENANT_MOVE_TARGETS),
            ),
          inject: [ShardRouter, DirectoryStore, TenantMoveConfig.token],
        },
        {
          provide: TenantMoves,
          useFactory: (
            shards: TenantMoveShards,
            transfer: TenantDataTransfer,
            gate: TenantWriteGate,
            fence: TenantMoveFence,
            transition: PlacementTransition,
            lister: ShardLister,
            listener: TenantMoveListener | undefined,
          ) =>
            new TenantMoves(
              shards,
              transfer,
              gate,
              fence,
              transition,
              lister,
              listener,
            ),
          inject: [
            TenantMoveShards,
            TenantDataTransfer,
            TenantWriteGate,
            TenantMoveFence,
            PlacementTransition,
            ShardLister,
            { token: TenantMoveListener, optional: true },
          ],
        },
        {
          provide: calls,
          useFactory: (moves: TenantMoves) => new calls(moves),
          inject: [TenantMoves],
        },
      ],
      exports: [TenantMoves],
    };
  }

  private static listenerProviders(
    options: TenantMoveFeatureOptions,
  ): Provider[] {
    return options.listener === undefined
      ? []
      : [{ provide: TenantMoveListener, useClass: options.listener }];
  }
}
