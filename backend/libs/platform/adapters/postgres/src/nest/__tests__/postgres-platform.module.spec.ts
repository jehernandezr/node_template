import { Global, Module, type DynamicModule } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { Clock, IdempotencyStore, IdGenerator } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { LoggerPort, MetricsPort } from '@platform/observability';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import {
  AcrossShards,
  TenantMaintenanceSession,
  CatalogDataSource,
  EntityManagerProvider,
  PersistenceContextProvider,
  TypeOrmTransactionManager,
} from '@platform/persistence';
import {
  FakeDataSourceFactory,
  FakeInstanceEndpointResolver,
  FixedPersistenceContextProvider,
} from '@platform/persistence/test-utils';
import { platformCatalogEntities } from '../../platform-database-sets.ts';
import { PostgresPlatformModule } from '../postgres-platform.module.ts';
import { DirectoryShardLister } from '../../directory/directory-shard-lister.ts';
import { PlatformEntityManagers } from '../../database/platform-entity-managers.ts';
import { ShardBinding } from '../../database/shard-binding.ts';
import { ShardedRelayScopes } from '../../relay/sharded-relay-scopes.ts';
import { TypeOrmDirectoryStore } from '../../stores/typeorm-directory-store.ts';
import { TypeOrmIdempotencyStore } from '../../stores/typeorm-idempotency-store.ts';
import { TypeOrmOutboxStore } from '../../stores/typeorm-outbox-store.ts';
import { TypeOrmProcessedMessageStore } from '../../stores/typeorm-processed-message-store.ts';
import { RecordingAcrossShards, UnusedCollaborator } from './utils/index.ts';

const TENANT = 'tenant-a';

describe('PostgresPlatformModule', () => {
  let acrossShards: RecordingAcrossShards;
  let factory: FakeDataSourceFactory;
  let catalog: CatalogDataSource;

  beforeEach(() => {
    acrossShards = new RecordingAcrossShards();
    factory = new FakeDataSourceFactory(platformCatalogEntities);
    catalog = new CatalogDataSource(
      factory,
      new FakeInstanceEndpointResolver(),
      { DB_CATALOG_NAME: 'platform_catalog', DB_CATALOG_INSTANCE: 'main' },
    );
  });

  function catalogModes(): string[] {
    return factory.created.flatMap((source) =>
      source.runners.map((runner) => runner.getReplicationMode()),
    );
  }

  function compile(platform: DynamicModule): Promise<TestingModule> {
    @Global()
    @Module({
      providers: [
        {
          provide: EntityManagerProvider,
          useValue: new UnusedCollaborator('EntityManagerProvider'),
        },
        {
          provide: TypeOrmTransactionManager,
          useValue: new UnusedCollaborator('TypeOrmTransactionManager'),
        },
        { provide: AcrossShards, useValue: acrossShards },
        {
          provide: TenantMaintenanceSession,
          useValue: new UnusedCollaborator('TenantMaintenanceSession'),
        },
        {
          provide: PersistenceContextProvider,
          useValue: new FixedPersistenceContextProvider(),
        },
        { provide: CatalogDataSource, useValue: catalog },
        { provide: Clock, useValue: new FixedClock() },
        { provide: IdGenerator, useValue: new SequentialIdGenerator() },
        { provide: LoggerPort, useValue: new RecordingLogger() },
        { provide: MetricsPort, useValue: new InMemoryMetrics() },
      ],
      exports: [
        EntityManagerProvider,
        TypeOrmTransactionManager,
        AcrossShards,
        TenantMaintenanceSession,
        PersistenceContextProvider,
        CatalogDataSource,
        Clock,
        IdGenerator,
        LoggerPort,
        MetricsPort,
      ],
    })
    class CollaboratorsModule {}

    return Test.createTestingModule({
      imports: [CollaboratorsModule, platform],
    }).compile();
  }

  it('resolves every platform store, the lister and the relay scopes', async () => {
    const moduleRef = await compile(PostgresPlatformModule.forRoot());

    expect(moduleRef.get(TypeOrmOutboxStore)).toBeInstanceOf(
      TypeOrmOutboxStore,
    );
    expect(moduleRef.get(TypeOrmProcessedMessageStore)).toBeInstanceOf(
      TypeOrmProcessedMessageStore,
    );
    expect(moduleRef.get(TypeOrmIdempotencyStore)).toBeInstanceOf(
      TypeOrmIdempotencyStore,
    );
    expect(moduleRef.get(TypeOrmDirectoryStore)).toBeInstanceOf(
      TypeOrmDirectoryStore,
    );
    expect(moduleRef.get(DirectoryShardLister)).toBeInstanceOf(
      DirectoryShardLister,
    );
    expect(moduleRef.get(ShardedRelayScopes)).toBeInstanceOf(
      ShardedRelayScopes,
    );
    expect(moduleRef.get(PlatformEntityManagers)).toBeInstanceOf(
      PlatformEntityManagers,
    );
    expect(moduleRef.get(ShardBinding)).toBeInstanceOf(ShardBinding);
  });

  it('binds the idempotency port to the same instance as its adapter', async () => {
    const moduleRef = await compile(PostgresPlatformModule.forRoot());

    expect(moduleRef.get(IdempotencyStore)).toBe(
      moduleRef.get(TypeOrmIdempotencyStore),
    );
  });

  describe('without options', () => {
    it('reads the directory from the catalog replica and a miss again from the primary', async () => {
      const moduleRef = await compile(PostgresPlatformModule.forRoot());

      await moduleRef.get(TypeOrmDirectoryStore).getPlacement(TENANT);

      expect(catalogModes()).toEqual(['slave', 'master']);
    });

    it('runs the relay pass with the default shard timeout', async () => {
      const moduleRef = await compile(PostgresPlatformModule.forRoot());

      await moduleRef.get(ShardedRelayScopes).forEach(() => Promise.resolve());

      expect(acrossShards.calls).toEqual([
        { shardTimeoutMs: ShardedRelayScopes.DEFAULT_SHARD_TIMEOUT_MS },
      ]);
    });
  });

  describe('with forRoot options', () => {
    it('reads the directory from the catalog primary and passes the relay tuning', async () => {
      const moduleRef = await compile(
        PostgresPlatformModule.forRoot({
          directoryReadPrimary: true,
          relay: { concurrency: 2, shardTimeoutMs: 1_000 },
        }),
      );

      await moduleRef.get(TypeOrmDirectoryStore).getPlacement(TENANT);
      await moduleRef.get(ShardedRelayScopes).forEach(() => Promise.resolve());

      expect(catalogModes()).toEqual(['master']);
      expect(acrossShards.calls).toEqual([
        { concurrency: 2, shardTimeoutMs: 1_000 },
      ]);
    });
  });

  describe('with forRootAsync', () => {
    it('builds the options with the factory', async () => {
      const moduleRef = await compile(
        PostgresPlatformModule.forRootAsync({
          useFactory: () => ({
            directoryReadPrimary: true,
            relay: { concurrency: 3 },
          }),
        }),
      );

      await moduleRef.get(TypeOrmDirectoryStore).getPlacement(TENANT);
      await moduleRef.get(ShardedRelayScopes).forEach(() => Promise.resolve());

      expect(catalogModes()).toEqual(['master']);
      expect(acrossShards.calls).toEqual([
        {
          concurrency: 3,
          shardTimeoutMs: ShardedRelayScopes.DEFAULT_SHARD_TIMEOUT_MS,
        },
      ]);
      expect(moduleRef.get(IdempotencyStore)).toBe(
        moduleRef.get(TypeOrmIdempotencyStore),
      );
    });
  });
});
