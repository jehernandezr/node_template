import {
  ConsistentHashStrategy,
  ShardRouter,
  TenantStatus,
} from '@platform/sharding';

import { ActorType } from '@platform/observability';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { FixedClock } from '@platform/kernel/test-utils';
import {
  InMemoryDirectoryStore,
  PlacementBuilder,
  TestTenants,
} from '@platform/sharding/test-utils';
import { OptimisticWriter } from '../../../optimistic-writer.ts';
import { PersistenceFeature } from '../../../persistence-feature.ts';
import { RepositoryKit } from '../../../repository-kit.ts';
import { ShardDataSources } from '../../../shard-data-sources.ts';
import { ShardResolver } from '../../../shard-resolver.ts';
import { EntityManagerProvider } from '../../../entity-manager-provider.ts';
import { ReplicaRunners } from '../../../replica-runners.ts';
import { TypeOrmTransactionManager } from '../../../typeorm-transaction-manager.ts';
import { FakeDataSourceFactory } from './fake-data-source-factory.ts';
import { FakeInstanceEndpointResolver } from './fake-instance-endpoint-resolver.ts';
import { FixedPersistenceContextProvider } from './fixed-persistence-context-provider.ts';
import type { StubDataSource } from './stub-data-source.ts';
import { ProbeEntity } from '../samples/probe.entity.ts';

/**
 * Sharding layer wired by hand over `DataSource`s without a database: two tenants in two logical shards
 * of the same instance, to test routing, transactions and repositories without PostgreSQL.
 */
export class StubShardedLayer {
  static readonly TENANT_A = TestTenants.One;
  static readonly TENANT_B = TestTenants.Two;
  static readonly SHARD_A = 'stub_shard_a';
  static readonly SHARD_B = 'stub_shard_b';
  static readonly INSTANCE = 'stub-instance';

  readonly directory = new InMemoryDirectoryStore();
  readonly router: ShardRouter;
  readonly clock = new FixedClock();
  readonly factory = new FakeDataSourceFactory([ProbeEntity]);
  readonly endpoints = new FakeInstanceEndpointResolver();
  readonly sources: ShardDataSources;
  readonly context = new FixedPersistenceContextProvider();
  readonly resolver: ShardResolver;
  readonly logger = new RecordingLogger();
  readonly transactions: TypeOrmTransactionManager;
  readonly provider: EntityManagerProvider;

  constructor() {
    this.directory.setPlacement(
      PlacementBuilder.aPlacement()
        .withTenantId(StubShardedLayer.TENANT_A)
        .withRegion('eu')
        .withShardGroup(StubShardedLayer.SHARD_A)
        .withStatus(TenantStatus.Active)
        .build(),
    );
    this.directory.setPlacement(
      PlacementBuilder.aPlacement()
        .withTenantId(StubShardedLayer.TENANT_B)
        .withRegion('eu')
        .withShardGroup(StubShardedLayer.SHARD_B)
        .withStatus(TenantStatus.Active)
        .build(),
    );
    this.directory.setInstance(
      StubShardedLayer.SHARD_A,
      StubShardedLayer.INSTANCE,
    );
    this.directory.setInstance(
      StubShardedLayer.SHARD_B,
      StubShardedLayer.INSTANCE,
    );

    this.router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory: this.directory,
    });
    this.sources = new ShardDataSources(
      this.factory,
      this.endpoints,
      this.clock,
      {
        idleTtlMs: 60_000,
      },
    );
    this.resolver = new ShardResolver(this.router, this.sources);
    this.transactions = new TypeOrmTransactionManager(
      this.resolver,
      this.context,
      this.logger,
    );
    this.provider = new EntityManagerProvider(
      this.resolver,
      this.transactions,
      new ReplicaRunners(new InMemoryMetrics(), this.logger),
    );
  }

  /** Sets the request context as a user of the given tenant. */
  asTenant(tenantId: string, userId?: string): void {
    this.context.set({
      tenantId,
      userId,
      actorId: 'stub-actor',
      actorType: ActorType.User,
      traceId: '0193f1c2000070008000000000000001',
    });
  }

  /**
   * The kit a repository of the feature gets from `PersistenceModule`, over this layer.
   * @param feature Sharding declaration of the module.
   * @returns The kit.
   */
  kit(feature = new PersistenceFeature({})): RepositoryKit {
    return new RepositoryKit(
      feature,
      this.provider,
      new OptimisticWriter(),
      this.context,
    );
  }

  /** The last `DataSource` created for that logical shard, to read its `runners`. */
  dataSource(shard: string): StubDataSource {
    const found = [...this.factory.created]
      .reverse()
      .find((ds) => ds.label === shard);
    if (found === undefined) {
      throw new Error(`No DataSource was created for ${shard}`);
    }
    return found;
  }
}
