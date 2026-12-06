import type { ShardRouter } from '@platform/sharding';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryMetrics } from '@platform/observability/test-utils';
import type { EntityManager } from 'typeorm';
import type { PersistenceContextProvider } from '../../context/persistence-context-provider.ts';
import { EntityManagerProvider } from '../../entity-manager-provider.ts';
import type { ManagerRequest } from '../../model/manager-request.ts';
import { ReplicaRunners } from '../../replica-runners.ts';
import { ShardDataSources } from '../../shard-data-sources.ts';
import { ShardResolver } from '../../shard-resolver.ts';
import { TypeOrmTransactionManager } from '../../typeorm-transaction-manager.ts';
import { FakeDataSourceFactory } from './fake-data-source-factory.ts';
import { FakeInstanceEndpointResolver } from './fake-instance-endpoint-resolver.ts';
import { RecordingLogger } from './recording-logger.ts';
import type { StubDataSource } from './stub-data-source.ts';
import type { StubQueryRunner } from './stub-query-runner.ts';

/**
 * `EntityManagerProvider` without a database: resolution and transactions are real, but `run` provides
 * the manager of the single `StubQueryRunner` of the `StubDataSource` and records each request.
 */
export class FakeEntityManagerProvider extends EntityManagerProvider {
  readonly requests: ManagerRequest[] = [];
  readonly dataSource: StubDataSource;
  private readonly runnerInstance: StubQueryRunner;

  constructor(
    context: PersistenceContextProvider,
    router: ShardRouter,
    dataSource: StubDataSource,
  ) {
    super(...FakeEntityManagerProvider.wiringFor(context, router));
    this.dataSource = dataSource;
    dataSource.createQueryRunner();
    this.runnerInstance = dataSource.runners[dataSource.runners.length - 1];
  }

  /** The `StubQueryRunner` used by the `run` requests. */
  get runner(): StubQueryRunner {
    return this.runnerInstance;
  }

  override run<T>(
    request: ManagerRequest,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    this.requests.push(request);
    return fn(this.runnerInstance.manager);
  }

  private static wiringFor(
    context: PersistenceContextProvider,
    router: ShardRouter,
  ): [ShardResolver, TypeOrmTransactionManager, ReplicaRunners] {
    const sources = new ShardDataSources(
      new FakeDataSourceFactory(),
      new FakeInstanceEndpointResolver(),
      new FixedClock(),
      { idleTtlMs: 60_000 },
    );
    const resolver = new ShardResolver(router, sources);
    const transactions = new TypeOrmTransactionManager(
      resolver,
      context,
      new RecordingLogger(),
    );
    return [
      resolver,
      transactions,
      new ReplicaRunners(new InMemoryMetrics(), new RecordingLogger()),
    ];
  }
}
