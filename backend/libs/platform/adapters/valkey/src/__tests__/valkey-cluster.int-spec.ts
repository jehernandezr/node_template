import { PartitionedBloomFilter } from '@platform/bloom';
import { runCachePortContract } from '@platform/cache/test-utils';
import { HealthState, SystemClock, SystemRandomSource } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { runUsageCounterStoreContract } from '@platform/metering/test-utils';
import { runRateLimiterContract } from '@platform/rate-limit/test-utils';
import {
  runPresenceTrackerContract,
  runRealtimeStreamContract,
} from '@platform/realtime/test-utils';
import { runAuthStateContract } from '@platform/auth/test-utils';
import {
  ConsistentHashStrategy,
  ShardAccess,
  ShardKey,
  ShardRouter,
  TenantStatus,
  type TenantPlacement,
} from '@platform/sharding';
import {
  InMemoryDirectoryStore,
  TestTenants,
  runRoutingCacheContract,
  runTenantWriteGateContract,
} from '@platform/sharding/test-utils';
import type { Cluster } from 'iovalkey';
import { ValkeyAuthRevocationFeed } from '../auth/valkey-auth-revocation-feed.js';
import { ValkeyAuthStateReader } from '../auth/valkey-auth-state-reader.js';
import { ValkeyAuthStateWriter } from '../auth/valkey-auth-state-writer.js';
import { ValkeyUsageCounterStore } from '../metering/valkey-usage-counter-store.js';
import { ValkeyPresenceTracker } from '../realtime/valkey-presence-tracker.js';
import { ValkeyRealtimeStream } from '../realtime/valkey-realtime-stream.js';
import { ValkeyAuthMode } from '../valkey-auth-mode.enum.js';
import type { ValkeyAuthRequest } from '../valkey-auth-request.js';
import { ValkeyAuthTokenProvider } from '../valkey-auth-token-provider.js';
import { ValkeyBloomFilter } from '../valkey-bloom-filter.js';
import { ValkeyCache } from '../valkey-cache.js';
import { ValkeyCircuit } from '../valkey-circuit.js';
import { ValkeyClientFactory } from '../valkey-client-factory.js';
import { ValkeyClusterCommandRunner } from '../valkey-cluster-command-runner.js';
import { ValkeyCommandExecutor } from '../valkey-command-executor.js';
import { ValkeyConnectionResolver } from '../valkey-connection-resolver.js';
import type { ValkeyConnectionSettings } from '../valkey-connection-settings.js';
import { ValkeyErrorTranslator } from '../valkey-error-translator.js';
import { ValkeyHealthIndicator } from '../valkey-health-indicator.js';
import { ValkeyJobLock } from '../valkey-job-lock.js';
import { ValkeyKeyspace } from '../valkey-keyspace.js';
import { ValkeyRateLimiter } from '../valkey-rate-limiter.js';
import { ValkeyRoutingCache } from '../valkey-routing-cache.js';
import { ValkeyShardDirectoryChannel } from '../valkey-shard-directory-channel.js';
import { ValkeySubscriberSource } from '../valkey-subscriber-source.js';
import { ValkeyWriteGate } from '../valkey-write-gate.js';
import { valkeyConfigSchema } from '../valkey.config.js';
import {
  PollUntil,
  ServerClock,
  ValkeyClusterTestServer,
} from './utils/index.js';

jest.setTimeout(120_000);

const PREFIX = 'orders';
const keyspace = new ValkeyKeyspace(PREFIX);
const T1 = '01941f29-7c00-7000-8000-000000000001';
const READ = {
  tenantId: T1,
  keyKind: ShardKey.Tenant,
  access: ShardAccess.Read,
} as const;

function placement(overrides: Partial<TenantPlacement> = {}): TenantPlacement {
  return {
    tenantId: T1,
    region: 'eu',
    shardGroup: ['shard-1'],
    status: TenantStatus.Active,
    version: 1,
    dedicated: false,
    ...overrides,
  };
}

/** Hands out a different token on each request. */
class CountingTokenProvider extends ValkeyAuthTokenProvider {
  readonly requests: ValkeyAuthRequest[] = [];

  override async token(request: ValkeyAuthRequest): Promise<string> {
    this.requests.push(request);
    return `token-${this.requests.length}`;
  }
}

/** Resolves the IAM mode of a serverless cache on a cluster without TLS, which the configuration refuses. */
class PlainIamResolver extends ValkeyConnectionResolver {
  constructor(
    private readonly port: number,
    private readonly provider: ValkeyAuthTokenProvider,
  ) {
    super();
  }

  override resolve(): ValkeyConnectionSettings {
    return {
      connection: {
        host: ValkeyClusterTestServer.HOST,
        port: this.port,
        tls: false,
        username: 'tokens',
      },
      auth: {
        provider: this.provider,
        request: { userId: 'tokens', cacheName: 'cache', serverless: true },
      },
      cluster: true,
    };
  }
}

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('Valkey adapters on a three-node cluster', () => {
  const server = new ValkeyClusterTestServer(PREFIX);

  const executorOver = (client: Cluster) =>
    new ValkeyCommandExecutor(
      new ValkeyClusterCommandRunner(client),
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new SystemClock()),
    );
  const executor = () => executorOver(server.connect());
  const routingCache = () => new ValkeyRoutingCache(executor(), keyspace);
  const subscribers = (connect: () => Cluster) =>
    new ValkeySubscriberSource({ create: async () => connect() });
  const directoryChannel = () =>
    new ValkeyShardDirectoryChannel(
      executor(),
      subscribers(() => server.connect()),
      keyspace,
    );
  const clock = () =>
    new ServerClock(server.superuser, `${PREFIX}:*`, (pattern) =>
      server.keys(pattern),
    );

  beforeAll(() => server.start(), 300_000);
  afterAll(() => server.stop());
  beforeEach(() => server.flush());

  it('spreads the slots over three primaries', async () => {
    const slots = (await server.superuser.call('CLUSTER', 'SLOTS')) as [
      number,
      number,
      [string, number],
    ][];

    expect(new Set(slots.map(([, , [, port]]) => port))).toEqual(
      new Set(server.ports),
    );
  });

  runCachePortContract('ValkeyCache on a cluster', () => {
    const serverClock = clock();
    return {
      cache: serverClock.scaled(new ValkeyCache(executor(), keyspace)),
      advance: (ms: number) => serverClock.advance(ms),
    };
  });

  runRoutingCacheContract('ValkeyRoutingCache on a cluster', async () => {
    const serverClock = clock();
    return {
      cache: serverClock.scaledRouting(routingCache()),
      advance: (ms: number) => serverClock.advance(ms),
    };
  });

  runRateLimiterContract(
    'ValkeyRateLimiter on a cluster',
    (limiterClock) => new ValkeyRateLimiter(executor(), keyspace, limiterClock),
  );

  runUsageCounterStoreContract(
    'ValkeyUsageCounterStore on a cluster',
    () => new ValkeyUsageCounterStore(executor(), keyspace),
  );

  runTenantWriteGateContract('ValkeyWriteGate on a cluster', {
    async create() {
      const gate = new ValkeyWriteGate(executor(), keyspace);
      await gate.open(TestTenants.One);
      await gate.open(TestTenants.Two);
      return gate;
    },
  });

  describe('real time', () => {
    const sources: ValkeySubscriberSource[] = [];

    afterAll(async () => {
      await Promise.all(sources.map((source) => source.close()));
    });

    runRealtimeStreamContract(
      'ValkeyRealtimeStream on a cluster',
      () => {
        const source = subscribers(() => server.connect());
        sources.push(source);
        return new ValkeyRealtimeStream(executor(), source, keyspace, {
          retained: 100,
          ttlMs: 60_000,
        });
      },
      { futureId: '9999999999999-0' },
    );

    runPresenceTrackerContract('ValkeyPresenceTracker on a cluster', () => {
      const presenceClock = new FixedClock();
      return {
        tracker: new ValkeyPresenceTracker(executor(), keyspace, presenceClock),
        advance: (ms) => presenceClock.advance(ms),
      };
    });
  });

  describe('auth state', () => {
    const sources: ValkeySubscriberSource[] = [];

    afterAll(async () => {
      await Promise.all(sources.map((source) => source.close()));
    });

    runAuthStateContract('ValkeyAuthState on a cluster', () => {
      const source = subscribers(() => server.connectAs());
      sources.push(source);
      return {
        reader: new ValkeyAuthStateReader(
          executorOver(server.connectAs()),
          new SystemClock(),
        ),
        writer: new ValkeyAuthStateWriter(
          executorOver(server.connectAs()),
          new SystemClock(),
        ),
        feed: new ValkeyAuthRevocationFeed(source),
      };
    });
  });

  describe('ValkeyBloomFilter on a cluster', () => {
    const create = (name: string, expectedItems: number) =>
      new ValkeyBloomFilter(executor(), {
        name,
        expectedItems,
        keyspace,
        ids: new SequentialIdGenerator(),
      });

    it('rebuilds from the source and swaps in one slot', async () => {
      const filter = create('tokens', 1_000);
      await filter.add('revoked-long-ago');
      async function* source(): AsyncIterable<readonly string[]> {
        yield ['fresh-1', 'fresh-2'];
      }

      await filter.rebuild(source());

      await expect(filter.mightContain('fresh-1')).resolves.toBe(true);
      await expect(filter.mightContain('revoked-long-ago')).resolves.toBe(
        false,
      );
      await expect(server.keys('*rebuild*')).resolves.toEqual([]);
    });

    it('works as partitions spread over the nodes', async () => {
      const filter = new PartitionedBloomFilter(
        Array.from({ length: 6 }, (_, index) => create(`hibp-${index}`, 500)),
      );
      const hashes = Array.from({ length: 1_500 }, (_, i) => `sha1-${i}`);

      await filter.addMany(hashes);

      const found = await Promise.all(
        hashes.slice(0, 100).map((hash) => filter.mightContain(hash)),
      );
      expect(found.every(Boolean)).toBe(true);
    });
  });

  describe('ValkeyJobLock on a cluster', () => {
    const lock = () =>
      new ValkeyJobLock(executor(), keyspace, new SystemRandomSource());

    it('lets exactly one of many concurrent instances take the job, and renews and releases it', async () => {
      const results = await Promise.all(
        Array.from({ length: 12 }, () => lock().tryAcquire('race', 10_000)),
      );
      const [lease] = results.filter((result) => result !== undefined);
      expect(results.filter((result) => result !== undefined)).toHaveLength(1);

      const owner = lock();
      await expect(
        owner.renew(lease ?? { name: 'race', token: '' }, 10_000),
      ).resolves.toBe(true);
      await owner.release(lease ?? { name: 'race', token: '' });
      await expect(lock().tryAcquire('race', 10_000)).resolves.toBeDefined();
    });
  });

  describe('directory changes over pub/sub', () => {
    async function routers(): Promise<{
      store: InMemoryDirectoryStore;
      mover: ShardRouter;
      other: ShardRouter;
      stop: () => Promise<void>;
    }> {
      const store = new InMemoryDirectoryStore();
      store.setInstance('shard-1', 'pg-1');
      store.setInstance('shard-2', 'pg-2');
      store.setInstance('shard-3', 'pg-3');
      store.setPlacement(placement({ shardGroup: ['shard-1'], version: 1 }));
      const mover = new ShardRouter({
        strategy: new ConsistentHashStrategy(),
        clock: new SystemClock(),
        directory: store,
        sharedCache: routingCache(),
        changes: directoryChannel(),
      });
      const other = new ShardRouter({
        strategy: new ConsistentHashStrategy(),
        clock: new SystemClock(),
        directory: store,
        sharedCache: routingCache(),
      });
      const stop = await other.listen(directoryChannel());
      await expect(other.resolve(READ)).resolves.toMatchObject({
        logicalShard: 'shard-1',
      });
      return { store, mover, other, stop };
    }

    it('drops the placement in another process right after a move', async () => {
      const { store, mover, other, stop } = await routers();

      store.setPlacement(placement({ shardGroup: ['shard-2'], version: 2 }));
      await mover.invalidate(T1, { version: 2 });

      await PollUntil.run(
        async () => (await other.resolve(READ)).logicalShard === 'shard-2',
      );
      await stop();
    });

    it('finds the topology again after a node restarts, and the subscriber hears the next notice', async () => {
      const { store, mover, other, stop } = await routers();
      const cache = new ValkeyCache(executor(), keyspace);
      const keys = Array.from({ length: 30 }, (_, index) => `key-${index}`);
      await Promise.all(keys.map((key) => cache.set(key, 'before')));

      for (let index = 0; index < server.ports.length; index += 1) {
        await server.restartNode(index);
      }

      await PollUntil.run(async () => {
        try {
          await Promise.all(keys.map((key) => cache.set(key, 'after')));
          return true;
        } catch {
          return false;
        }
      }, 30_000);
      await expect(cache.get('key-0')).resolves.toBe('after');
      store.setPlacement(placement({ shardGroup: ['shard-3'], version: 3 }));
      await PollUntil.run(async () => {
        await mover.invalidate(T1, { version: 3 }).catch(() => undefined);
        return (await other.resolve(READ)).logicalShard === 'shard-3';
      }, 30_000);
      await stop();
    });
  });

  describe('with the cluster stopped', () => {
    afterEach(() => server.startNodes());

    it('fails every adapter fast as unavailable and opens the breaker, then serves again once the cluster is back', async () => {
      const shared = executor();
      const cache = new ValkeyCache(shared, keyspace);
      const limiter = new ValkeyRateLimiter(
        shared,
        keyspace,
        new SystemClock(),
      );
      const lock = new ValkeyJobLock(
        shared,
        keyspace,
        new SystemRandomSource(),
      );
      const gate = new ValkeyWriteGate(shared, keyspace);
      const health = new ValkeyHealthIndicator(shared);
      await cache.set('warm', '1');

      await server.stopNodes();

      const unavailable = { code: 'PLATFORM.DEPENDENCY.UNAVAILABLE' };
      await expect(cache.get('warm')).rejects.toMatchObject(unavailable);
      await expect(
        limiter.consume('caller', {
          name: 'sign-in.ip',
          limit: 5,
          windowMs: 60_000,
        }),
      ).rejects.toMatchObject(unavailable);
      await expect(lock.tryAcquire('job', 10_000)).rejects.toMatchObject(
        unavailable,
      );
      await expect(gate.isClosed(T1)).resolves.toBe(true);
      await expect(routingCache().get(T1)).rejects.toMatchObject(unavailable);
      expect((await health.check()).state).not.toBe(HealthState.Up);

      await server.startNodes();
      await PollUntil.run(async () => {
        try {
          await cache.set('back', '1');
          return true;
        } catch {
          return false;
        }
      }, 30_000);
    });
  });

  describe('IAM tokens', () => {
    it('authenticates every node connection with an IAM token and requests a new one on each connect', async () => {
      await server.createUser(
        'tokens',
        'on',
        'nopass',
        '~tokens:*',
        '&tokens:*',
        '+@all',
        '-@dangerous',
      );
      const provider = new CountingTokenProvider();
      const factory = new ValkeyClientFactory(
        new PlainIamResolver(server.port, provider),
        valkeyConfigSchema.parse({ VALKEY_AUTH: ValkeyAuthMode.None }),
        {},
        provider,
      );
      const client = await factory.create();
      try {
        const cache = new ValkeyCache(
          new ValkeyCommandExecutor(
            factory.commandRunner(client),
            new ValkeyErrorTranslator(),
            new ValkeyCircuit(new SystemClock()),
          ),
          new ValkeyKeyspace('tokens'),
        );
        await PollUntil.run(async () => {
          try {
            await cache.set('probe', '1');
            return true;
          } catch {
            return false;
          }
        }, 30_000);

        await Promise.all(
          Array.from({ length: 30 }, (_, index) =>
            cache.set(`key-${index}`, '1'),
          ),
        );

        expect(provider.requests.length).toBeGreaterThanOrEqual(
          1 + server.ports.length,
        );
      } finally {
        client.disconnect();
      }
    });
  });
});
