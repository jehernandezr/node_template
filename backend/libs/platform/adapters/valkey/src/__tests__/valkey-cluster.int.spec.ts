import { randomUUID } from 'node:crypto';
import { PartitionedBloomFilter } from '@platform/bloom';
import { runCachePortContract } from '@platform/cache/test-utils';
import { HealthState, SystemClock, SystemRandomSource } from '@platform/kernel';
import {
  ContainerRuntime,
  Eventually,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { runUsageCounterStoreContract } from '@platform/metering/test-utils';
import { runRateLimiterContract } from '@platform/rate-limit/test-utils';
import {
  runPresenceTrackerContract,
  runRealtimeStreamContract,
} from '@platform/realtime/test-utils';
import { RevocationReason } from '@platform/auth';
import { runAuthStateContract } from '@platform/auth/test-utils';
import {
  ConsistentHashStrategy,
  ShardDirectoryChangeKind,
  ShardingEvent,
  ShardAccess,
  ShardKey,
  ShardRouter,
  TenantStatus,
  type TenantPlacement,
} from '@platform/sharding';
import {
  InMemoryDirectoryStore,
  TestMoves,
  TestTenants,
  runRoutingCacheContract,
  runTenantWriteGateContract,
} from '@platform/sharding/test-utils';
import { ValkeyAuthRevocationFeed } from '../auth/valkey-auth-revocation-feed.ts';
import { ValkeyAuthStateReader } from '../auth/valkey-auth-state-reader.ts';
import { ValkeyAuthStateWriter } from '../auth/valkey-auth-state-writer.ts';
import { ValkeyUsageCounterStore } from '../metering/valkey-usage-counter-store.ts';
import { ValkeyPresenceTracker } from '../realtime/valkey-presence-tracker.ts';
import { ValkeyRealtimeStream } from '../realtime/valkey-realtime-stream.ts';
import type { ValkeyAuthRequest } from '../valkey-auth-request.ts';
import { ValkeyAuthTokenProvider } from '../valkey-auth-token-provider.ts';
import { ValkeyBloomFilter } from '../valkey-bloom-filter.ts';
import { ValkeyCache } from '../valkey-cache.ts';
import { ValkeyClientFactory } from '../valkey-client-factory.ts';
import { ValkeyHealthIndicator } from '../valkey-health-indicator.ts';
import { ValkeyJobLock } from '../valkey-job-lock.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyRateLimiter } from '../valkey-rate-limiter.ts';
import { ValkeyRoutingCache } from '../valkey-routing-cache.ts';
import { ValkeyShardDirectoryChannel } from '../valkey-shard-directory-channel.ts';
import { ValkeyWriteGate } from '../valkey-write-gate.ts';
import { valkeyConfigSchema } from '../valkey.config.ts';
import { ValkeyAuthMode } from '../valkey-auth-mode.enum.ts';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import type { ValkeySubscriberSource } from '../valkey-subscriber-source.ts';
import {
  PlainTextConnectionResolver,
  RecordingCircuitListener,
  ServerClock,
  ValkeyClusterTestServer,
  ValkeyClusterUser,
} from './utils/index.ts';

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

/** Hands out the password of the user as its token and counts the requests. */
class CountingTokenProvider extends ValkeyAuthTokenProvider {
  readonly requests: ValkeyAuthRequest[] = [];

  constructor(private readonly password: string) {
    super();
  }

  override async token(request: ValkeyAuthRequest): Promise<string> {
    this.requests.push(request);
    return this.password;
  }
}

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('Valkey adapters on a three-node cluster', () => {
  const server = new ValkeyClusterTestServer(PREFIX);

  const executor = () => server.executor();
  const routingCache = () => new ValkeyRoutingCache(executor(), keyspace);
  const directoryChannel = (subscribers: ValkeySubscriberSource) =>
    new ValkeyShardDirectoryChannel(executor(), subscribers, keyspace);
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
      await gate.open(TestTenants.One, TestMoves.One);
      await gate.open(TestTenants.Two, TestMoves.One);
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
        const source = server.subscribers();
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
      const source = server.subscribers(ValkeyClusterUser.Default);
      sources.push(source);
      return {
        reader: new ValkeyAuthStateReader(
          server.executor(ValkeyClusterUser.Default),
          new SystemClock(),
        ),
        writer: new ValkeyAuthStateWriter(
          server.executor(ValkeyClusterUser.Default),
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
      const [lease] = results.filter((result) => result !== null);
      expect(results.filter((result) => result !== null)).toHaveLength(1);

      const owner = lock();
      await expect(
        owner.renew(lease ?? { name: 'race', token: '' }, 10_000),
      ).resolves.toBe(true);
      await owner.release(lease ?? { name: 'race', token: '' });
      await expect(lock().tryAcquire('race', 10_000)).resolves.not.toBeNull();
    });
  });

  describe('directory changes over pub/sub', () => {
    const sources: ValkeySubscriberSource[] = [];
    const channel = () => {
      const source = server.subscribers();
      sources.push(source);
      return directoryChannel(source);
    };

    afterAll(async () => {
      await Promise.all(sources.map((source) => source.close()));
    });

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
        changes: channel(),
      });
      const other = new ShardRouter({
        strategy: new ConsistentHashStrategy(),
        clock: new SystemClock(),
        directory: store,
        sharedCache: routingCache(),
      });
      const stop = await other.listen(channel());
      await expect(other.resolve(READ)).resolves.toMatchObject({
        logicalShard: 'shard-1',
      });
      return { store, mover, other, stop };
    }

    it('drops the placement in another process right after a move', async () => {
      const { store, mover, other, stop } = await routers();

      store.setPlacement(placement({ shardGroup: ['shard-2'], version: 2 }));
      await mover.invalidate(T1, { version: 2 });

      await Eventually.until(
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

      await Eventually.until(async () => {
        try {
          await Promise.all(keys.map((key) => cache.set(key, 'after')));
          return true;
        } catch {
          return false;
        }
      }, 30_000);
      await expect(cache.get('key-0')).resolves.toBe('after');
      store.setPlacement(placement({ shardGroup: ['shard-3'], version: 3 }));
      await Eventually.until(async () => {
        await mover.invalidate(T1, { version: 3 }).catch(() => undefined);
        return (await other.resolve(READ)).logicalShard === 'shard-3';
      }, 30_000);
      await stop();
    });
  });

  describe('when every node drops the connections of the client', () => {
    it('serves a burst of commands once the client reconnects, and keeps the breaker closed', async () => {
      const client = await server.connect();
      const circuit = new ValkeyCircuit(new SystemClock());
      const listener = new RecordingCircuitListener();
      circuit.subscribe(listener);
      const cache = new ValkeyCache(
        new ValkeyCommandExecutor(
          server.factory().commandRunner(client),
          new ValkeyErrorTranslator(),
          circuit,
        ),
        keyspace,
      );
      const burst = Array.from({ length: 30 }, (_, index) => `burst-${index}`);
      await Promise.all(burst.map((key) => cache.set(key, 'before')));

      const killed = await server.callOnEveryNode([
        'CLIENT',
        'KILL',
        'USER',
        PREFIX,
      ]);
      await Promise.all(burst.map((key) => cache.set(key, 'after')));

      expect(killed.every((count) => Number(count) > 0)).toBe(true);
      expect(listener.events).toEqual([]);
      expect(circuit.open).toBe(false);
      await expect(
        Promise.all(burst.map((key) => cache.get(key))),
      ).resolves.toEqual(burst.map(() => 'after'));
    });
  });

  describe('with the cluster stopped', () => {
    const sources: ValkeySubscriberSource[] = [];
    const source = (user = ValkeyClusterUser.Service) => {
      const opened = server.subscribers(user);
      sources.push(opened);
      return opened;
    };
    const unavailable = { code: 'PLATFORM.DEPENDENCY.UNAVAILABLE' };

    afterEach(async () => {
      await server.startNodes();
      await Promise.all(sources.map((opened) => opened.close()));
      sources.length = 0;
    });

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
      const bloom = new ValkeyBloomFilter(shared, {
        name: 'stopped',
        expectedItems: 100,
        keyspace,
        ids: new SequentialIdGenerator(),
      });
      const stream = new ValkeyRealtimeStream(shared, source(), keyspace, {
        retained: 100,
        ttlMs: 60_000,
      });
      const presence = new ValkeyPresenceTracker(
        shared,
        keyspace,
        new SystemClock(),
      );
      const directory = directoryChannel(source());
      const authExecutor = server.executor(ValkeyClusterUser.Default);
      const reader = new ValkeyAuthStateReader(authExecutor, new SystemClock());
      const writer = new ValkeyAuthStateWriter(authExecutor, new SystemClock());
      const feed = new ValkeyAuthRevocationFeed(
        source(ValkeyClusterUser.Default),
      );
      await cache.set('warm', '1');
      await bloom.add('warm');
      await reader.userEpoch('warm-user');

      await server.stopNodes();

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
      await expect(bloom.mightContain('warm')).rejects.toMatchObject(
        unavailable,
      );
      await expect(
        stream.append('user-1', { type: 'notification', data: {} }),
      ).rejects.toMatchObject(unavailable);
      await expect(
        stream.subscribe('user-1', () => undefined),
      ).rejects.toThrow();
      await expect(
        presence.connected('user-1', 'connection-1', 30_000),
      ).rejects.toMatchObject(unavailable);
      await expect(reader.isSessionRevoked('s-1')).rejects.toMatchObject(
        unavailable,
      );
      await expect(reader.userEpoch('warm-user')).rejects.toMatchObject(
        unavailable,
      );
      await expect(
        writer.revokeSession('s-1', 60_000, RevocationReason.Logout),
      ).rejects.toMatchObject(unavailable);
      await expect(feed.subscribe(() => undefined)).rejects.toThrow();
      await expect(directory.subscribe(() => undefined)).rejects.toThrow();
      await expect(
        directory.publish({
          type: ShardingEvent.ShardDirectoryChanged,
          kind: ShardDirectoryChangeKind.TenantPlacement,
          tenantId: T1,
          version: 2,
        }),
      ).rejects.toMatchObject(unavailable);
      expect((await health.check()).state).not.toBe(HealthState.Up);

      await server.startNodes();
      await Eventually.until(async () => {
        try {
          await cache.set('back', '1');
          return true;
        } catch {
          return false;
        }
      }, 30_000);
    });

    it('never runs a command that failed while the cluster was lost once the cluster returns', async () => {
      const client = await server.connect();
      const runner = server.factory().commandRunner(client);
      await runner.call('SET', [`${PREFIX}:warm`, '1']);

      await server.stopNodes();
      await expect(
        runner.call('SET', [`${PREFIX}:late`, '1']),
      ).rejects.toThrow();
      await server.startNodes();

      await Eventually.until(async () => {
        try {
          await runner.call('SET', [`${PREFIX}:back`, '1']);
          return true;
        } catch {
          return false;
        }
      }, 30_000);
      await expect(server.keys(`${PREFIX}:late`)).resolves.toEqual([]);
    });
  });

  describe('IAM tokens', () => {
    const admin = { username: 'iam-admin', password: randomUUID() };
    const tokenPassword = randomUUID();

    afterEach(async () => {
      await server.callOnEveryNode(['ACL', 'SETUSER', 'default', 'on'], admin);
      await server.callOnEveryNode(['ACL', 'DELUSER', admin.username]);
    });

    it('authenticates every node connection with an IAM token and requests a new one on each connect', async () => {
      await server.createUser(
        admin.username,
        'on',
        `>${admin.password}`,
        '~*',
        '&*',
        '+@all',
      );
      await server.createUser(
        'tokens',
        'on',
        `>${tokenPassword}`,
        '~tokens:*',
        '&tokens:*',
        '+@all',
        '-@dangerous',
      );
      await server.callOnEveryNode(['ACL', 'SETUSER', 'default', 'off'], admin);
      const provider = new CountingTokenProvider(tokenPassword);
      const factory = new ValkeyClientFactory(
        new PlainTextConnectionResolver(),
        valkeyConfigSchema.parse({
          ...server.environment(),
          VALKEY_TLS: 'true',
          VALKEY_USER: 'tokens',
          VALKEY_AUTH: ValkeyAuthMode.IamServerless,
          VALKEY_CACHE_NAME: 'cache',
        }),
        { commandTimeoutMs: 5_000 },
        provider,
        new SystemClock(),
      );
      const client = await factory.create();
      client.on('error', () => undefined);
      try {
        const cache = new ValkeyCache(
          new ValkeyCommandExecutor(
            factory.commandRunner(client),
            new ValkeyErrorTranslator(),
            new ValkeyCircuit(new SystemClock()),
          ),
          new ValkeyKeyspace('tokens'),
        );
        await Eventually.until(async () => {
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
        const sessions = await server.callOnEveryNode(
          ['CLIENT', 'LIST', 'USER', 'tokens'],
          admin,
        );
        expect(
          sessions.every((list) => String(list).includes('user=tokens')),
        ).toBe(true);
      } finally {
        client.disconnect();
      }
    });
  });
});
