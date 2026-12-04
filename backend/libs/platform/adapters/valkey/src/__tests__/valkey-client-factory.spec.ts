import { PlatformErrorCode } from '@contracts/platform';
import { FailureClassifier } from '@platform/primitives';
import {
  ResilienceEventKind,
  ResilienceRegistryFactory,
} from '@platform/resilience';
import { ConfigValidationError } from '@platform/config';
import {
  CacheAside,
  NoopCacheErrorReporter,
  NoTransactionScope,
  VersionedKeyspace,
  CallerWait,
  SingleFlight,
  TtlJitter,
} from '@platform/cache';
import {
  FailureKind,
  SystemClock,
  SystemRandomSource,
  UuidV7IdGenerator,
} from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { EventEmitter } from 'node:events';
import { Cluster, Valkey } from 'iovalkey';
import * as clusterSubscriberModule from 'iovalkey/built/cluster/ClusterSubscriber.js';
import { ValkeyAuthMode } from '../valkey-auth-mode.enum.js';
import type { ValkeyAuthRequest } from '../valkey-auth-request.js';
import { ValkeyAuthTokenProvider } from '../valkey-auth-token-provider.js';
import { ValkeyCache } from '../valkey-cache.js';
import { ValkeyClientFactory } from '../valkey-client-factory.js';
import { ValkeyAuthRevocationFeed } from '../auth/valkey-auth-revocation-feed.js';
import { ValkeyClusterCommandRunner } from '../valkey-cluster-command-runner.js';
import { ValkeyClientStatus } from '../valkey-client-status.enum.js';
import { ValkeyClusterSubscriber } from '../valkey-cluster-subscriber.js';
import { ValkeyClusterTokens } from '../valkey-cluster-tokens.js';
import { PollUntil } from './utils/index.js';
import { ValkeyCommandExecutor } from '../valkey-command-executor.js';
import { ValkeyConnectionResolver } from '../valkey-connection-resolver.js';
import { ValkeyErrorTranslator } from '../valkey-error-translator.js';
import { ValkeyCircuit } from '../valkey-circuit.js';
import { ValkeyKeyspace } from '../valkey-keyspace.js';
import { ValkeyShardDirectoryChannel } from '../valkey-shard-directory-channel.js';
import { ValkeySubscriberOpener } from '../valkey-subscriber-opener.js';
import { ValkeySubscriberSource } from '../valkey-subscriber-source.js';
import { valkeyConfigSchema } from '../valkey.config.js';

/** Hands out a different token on each request and records whom it gave it to. */
class CountingTokenProvider extends ValkeyAuthTokenProvider {
  readonly requests: ValkeyAuthRequest[] = [];

  override async token(request: ValkeyAuthRequest): Promise<string> {
    this.requests.push(request);
    return `token-${this.requests.length}`;
  }
}

const DOWN = {
  VALKEY_HOST: '127.0.0.1',
  VALKEY_PORT: '1',
  VALKEY_USER: 'svc',
};

function factoryFor(
  env: Record<string, string>,
  provider?: ValkeyAuthTokenProvider,
): ValkeyClientFactory {
  return new ValkeyClientFactory(
    new ValkeyConnectionResolver(),
    valkeyConfigSchema.parse(env),
    { connectTimeoutMs: 200, connectionName: 'orders' },
    provider,
    new SystemClock(),
  );
}

async function standalone(factory: ValkeyClientFactory): Promise<Valkey> {
  const client = await factory.create();
  if (!(client instanceof Valkey)) {
    throw new Error('expected a standalone client');
  }
  return client;
}

async function cluster(factory: ValkeyClientFactory): Promise<Cluster> {
  const client = await factory.create();
  if (!(client instanceof Cluster)) {
    throw new Error('expected a cluster client');
  }
  client.on('error', () => undefined);
  return client;
}

describe('ValkeyClientFactory', () => {
  it('rejects an inconsistent configuration listing every variable', async () => {
    await expect(factoryFor({}).create()).rejects.toBeInstanceOf(
      ConfigValidationError,
    );
  });

  it('creates a client that connects on the first command, as the configured user', async () => {
    const client = await standalone(factoryFor(DOWN));
    try {
      expect(client.status).toBe('wait');
      expect(client.options.username).toBe('svc');
      expect(client.options.connectionName).toBe('orders');
      expect(client.options.password).toBeFalsy();
    } finally {
      client.disconnect();
    }
  });

  it('creates a client from a URL', async () => {
    const client = await standalone(
      factoryFor({
        VALKEY_URL: 'redis://127.0.0.1:1',
      }),
    );
    try {
      expect(client.options.port).toBe(1);
    } finally {
      client.disconnect();
    }
  });

  it('uses TLS when the configuration asks for it', async () => {
    const client = await standalone(
      factoryFor({ ...DOWN, VALKEY_TLS: 'true' }),
    );
    try {
      expect(client.options.tls).toEqual({});
    } finally {
      client.disconnect();
    }
  });

  it('fails with a transient error and the cache breaker opens when Valkey is down', async () => {
    const client = await standalone(factoryFor(DOWN));
    try {
      const cache = new ValkeyCache(
        new ValkeyCommandExecutor(
          client,
          new ValkeyErrorTranslator(),
          new ValkeyCircuit(new SystemClock()),
        ),
        new ValkeyKeyspace('svc'),
      );
      await expect(cache.get('a')).rejects.toMatchObject({
        code: PlatformErrorCode.DependencyUnavailable,
        failureKind: FailureKind.Transient,
      });

      const registry = new ResilienceRegistryFactory().create(
        {},
        {
          clock: new SystemClock(),
          random: new SystemRandomSource(),
          classifier: new FailureClassifier(),
        },
      );
      const events: ResilienceEventKind[] = [];
      registry.subscribe((event) => {
        events.push(event.kind);
      });
      const aside = new CacheAside(
        cache,
        new VersionedKeyspace(cache, {
          ids: new UuidV7IdGenerator(
            new SystemClock(),
            new SystemRandomSource(),
          ),
        }),
        {
          resilience: registry,
        },
        {
          transactions: new NoTransactionScope(),
          reporter: new NoopCacheErrorReporter(),
          wait: new CallerWait(new SystemClock()),
          singleFlight: new SingleFlight(new CallerWait(new SystemClock())),
          jitter: new TtlJitter(new SystemRandomSource()),
        },
      );
      for (let i = 0; i < 6; i += 1) {
        await expect(
          aside.getOrLoad({
            namespace: ['t1'],
            params: {},
            ttlMs: 1_000,
            load: async () => 'db',
          }),
        ).resolves.toBe('db');
      }
      expect(events).toContain(ResilienceEventKind.Break);
    } finally {
      client.disconnect();
    }
  });

  describe('with a token provider', () => {
    const iam = {
      ...DOWN,
      VALKEY_TLS: 'true',
      VALKEY_AUTH: ValkeyAuthMode.IamServerless,
      VALKEY_CACHE_NAME: 'node-template-dev-valkey',
    };

    it('asks for a fresh token before each connection and sends it as the password', async () => {
      const provider = new CountingTokenProvider();
      const client = await standalone(factoryFor(iam, provider));
      client.on('error', () => undefined);
      try {
        expect(provider.requests[0]).toEqual({
          userId: 'svc',
          cacheName: 'node-template-dev-valkey',
          serverless: true,
        });
        expect(client.options.password).toBe('token-1');
        await expect(client.call('GET', ['svc:a'])).rejects.toThrow();

        client.disconnect();
        await expect(client.connect()).rejects.toThrow();
        expect(provider.requests.length).toBeGreaterThan(1);
        expect(client.options.password).toBe(
          `token-${provider.requests.length}`,
        );
      } finally {
        client.disconnect();
      }
    });

    it('serves a reconnection that passes a callback', async () => {
      const client = await standalone(
        factoryFor(iam, new CountingTokenProvider()),
      );
      client.on('error', () => undefined);
      try {
        client.disconnect();
        const outcome = await new Promise<Error | null | undefined>(
          (resolve) => {
            void client
              .connect((error) => resolve(error))
              .catch(() => undefined);
          },
        );
        expect(outcome).toBeInstanceOf(Error);
      } finally {
        client.disconnect();
      }
    });

    it('does not create the client when the token cannot be obtained', async () => {
      const failing = new (class extends ValkeyAuthTokenProvider {
        async token(): Promise<string> {
          throw new Error('no credentials');
        }
      })();
      await expect(factoryFor(iam, failing).create()).rejects.toThrow(
        'no credentials',
      );
    });

    it('needs a provider for an IAM mode', async () => {
      await expect(factoryFor(iam).create()).rejects.toBeInstanceOf(
        ConfigValidationError,
      );
    });
  });

  describe('with VALKEY_CLUSTER', () => {
    const clustered = { ...DOWN, VALKEY_CLUSTER: 'true' };

    it('opens a cluster client that starts connecting, whose nodes take the connection options', async () => {
      const client = await cluster(
        factoryFor({ ...clustered, VALKEY_TLS: 'true' }),
      );
      try {
        expect(client.status).not.toBe(ValkeyClientStatus.Wait);
        expect(client.options.enableOfflineQueue).toBe(false);
        expect(client.options.redisOptions).toMatchObject({
          username: 'svc',
          connectionName: 'orders',
          connectTimeout: 200,
          maxRetriesPerRequest: 1,
          tls: {},
        });
      } finally {
        client.disconnect();
      }
    });

    it('keeps the host names the cluster announces instead of resolving them', async () => {
      const client = await cluster(factoryFor(clustered));
      try {
        const resolved = await new Promise<string>((resolve) =>
          client.options.dnsLookup?.('cache.example.test', (_, address) =>
            resolve(address),
          ),
        );
        expect(resolved).toBe('cache.example.test');
      } finally {
        client.disconnect();
      }
    });

    it('sends the commands and subscriptions of a cluster client through a runner and a subscriber that wait for it', async () => {
      const factory = factoryFor(clustered);
      const client = await cluster(factory);
      const single = await standalone(factoryFor(DOWN));
      try {
        expect(factory.commandRunner(client)).toBeInstanceOf(
          ValkeyClusterCommandRunner,
        );
        expect(factory.commandRunner(single)).toBe(single);
        expect(factory.subscriber(client)).toBeInstanceOf(
          ValkeyClusterSubscriber,
        );
        expect(factory.subscriber(single)).toBe(single);
        const opened = await new ValkeySubscriberOpener(factory).create();
        expect(opened).toBeInstanceOf(ValkeyClusterSubscriber);
        opened.disconnect();
      } finally {
        client.disconnect();
        single.disconnect();
      }
    });

    it('returns once its first connect fails, and then refuses commands and subscriptions within one connect timeout instead of queueing them', async () => {
      const factory = factoryFor(clustered);
      const client = await cluster(factory);
      const subscribers = new ValkeySubscriberSource(
        new ValkeySubscriberOpener(factory),
      );
      const executor = new ValkeyCommandExecutor(
        factory.commandRunner(client),
        new ValkeyErrorTranslator(),
        new ValkeyCircuit(new SystemClock()),
      );
      try {
        expect(client.status).not.toBe(ValkeyClientStatus.Connecting);
        expect(client.status).not.toBe(ValkeyClientStatus.Ready);
        await expect(
          factory.commandRunner(client).call('GET', ['svc:a']),
        ).rejects.toThrow();
        await expect(
          factory.subscriber(client).subscribe('svc:changes'),
        ).rejects.toMatchObject({
          code: PlatformErrorCode.DependencyUnavailable,
        });
        await expect(
          new ValkeyAuthRevocationFeed(subscribers).subscribe(() => undefined),
        ).rejects.toThrow();
        await expect(
          new ValkeyShardDirectoryChannel(
            executor,
            subscribers,
            new ValkeyKeyspace('svc'),
          ).subscribe(() => undefined),
        ).rejects.toThrow();

        await PollUntil.run(
          () => client.status === ValkeyClientStatus.Reconnecting,
          5_000,
        );
        await expect(
          factory.subscriber(client).subscribe('svc:changes'),
        ).rejects.toThrow();
      } finally {
        await subscribers.close();
        client.disconnect();
      }
    });

    it('refuses a cluster seeded by URL', async () => {
      await expect(
        factoryFor({
          VALKEY_URL: 'redis://127.0.0.1:1',
          VALKEY_CLUSTER: 'true',
        }).create(),
      ).rejects.toMatchObject({
        issues: [expect.objectContaining({ path: 'VALKEY_CLUSTER' })],
      });
    });

    it('requests a token for its identity before it starts connecting', async () => {
      const provider = new CountingTokenProvider();
      const client = await cluster(
        factoryFor(
          {
            ...clustered,
            VALKEY_TLS: 'true',
            VALKEY_AUTH: ValkeyAuthMode.IamServerless,
            VALKEY_CACHE_NAME: 'node-template-dev-valkey',
          },
          provider,
        ),
      );
      try {
        expect(provider.requests).toHaveLength(1);
        expect(provider.requests[0]).toEqual({
          userId: 'svc',
          cacheName: 'node-template-dev-valkey',
          serverless: true,
        });
      } finally {
        client.disconnect();
      }
    });
  });
});

/** The part of iovalkey's cluster subscriber selector the token test drives. */
interface SubscriberSelector {
  start(): void;
  stop(): void;
  getInstance(): Valkey | null;
}

/** iovalkey's own cluster subscriber selector, which no public entry exports. */
const ClusterSubscriber = (
  clusterSubscriberModule as unknown as {
    default: new (pool: never, emitter: EventEmitter) => SubscriberSelector;
  }
).default;

describe('ValkeyClusterTokens', () => {
  const request = { userId: 'svc', cacheName: 'cache', serverless: true };

  function node(): Valkey {
    const connection = new Valkey({
      host: '127.0.0.1',
      port: 1,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    connection.on('error', () => undefined);
    return connection;
  }

  it('authenticates every connect of a node and every copy of its options with the newest token, and renews it on each connect', async () => {
    const provider = new CountingTokenProvider();
    const tokens = new ValkeyClusterTokens(
      { provider, request },
      new FixedClock(new Date('2026-01-15T12:00:00.000Z')),
    );
    await tokens.next();
    const first = node();
    const second = node();
    tokens.attach(first);
    tokens.attach(second);
    try {
      expect(first.options.password).toBe('token-1');
      await expect(first.connect()).rejects.toThrow();
      await expect(second.connect()).rejects.toThrow();

      expect(provider.requests).toHaveLength(3);
      expect(first.options.password).toBe('token-3');
      expect({ ...second.options }.password).toBe('token-3');
      first.options.password = 'ignored';
      expect(first.options.password).toBe('token-3');
    } finally {
      first.disconnect();
      second.disconnect();
    }
  });

  it('gives each subscriber the cluster selects after a connection ends the newest token, since it never reconnects by itself', async () => {
    const provider = new CountingTokenProvider();
    const tokens = new ValkeyClusterTokens(
      { provider, request },
      new FixedClock(new Date('2026-01-15T12:00:00.000Z')),
    );
    await tokens.next();
    const sampled = node();
    tokens.attach(sampled);
    const pool = Object.assign(new EventEmitter(), {
      getNodes: () => [sampled],
    });
    const subscribers = new ClusterSubscriber(
      pool as never,
      new EventEmitter(),
    );
    try {
      subscribers.start();
      const first = subscribers.getInstance();
      await tokens.next();
      first?.emit('end');
      const second = subscribers.getInstance();

      expect(first?.options.password).toBe('token-1');
      expect(first?.options.retryStrategy).toBeNull();
      expect(second).not.toBe(first);
      expect(second?.options.password).toBe('token-2');
    } finally {
      subscribers.stop();
      sampled.disconnect();
    }
  });

  it('serves a connect that passes a callback', async () => {
    const tokens = new ValkeyClusterTokens(
      { provider: new CountingTokenProvider(), request },
      new FixedClock(new Date('2026-01-15T12:00:00.000Z')),
    );
    const connection = node();
    tokens.attach(connection);
    try {
      const outcome = await new Promise<Error | null | undefined>((resolve) => {
        void connection
          .connect((error) => resolve(error))
          .catch(() => undefined);
      });
      expect(outcome).toBeInstanceOf(Error);
    } finally {
      connection.disconnect();
    }
  });

  it('renews the newest token in the background once it gets old, and only once at a time', async () => {
    const provider = new CountingTokenProvider();
    const clock = new FixedClock(new Date('2026-01-15T12:00:00.000Z'));
    const tokens = new ValkeyClusterTokens({ provider, request }, clock);
    await tokens.next();

    clock.advance(ValkeyClusterTokens.RENEW_AFTER_MS - 1);
    expect(tokens.current()).toBe('token-1');
    expect(provider.requests).toHaveLength(1);

    clock.advance(1);
    expect(tokens.current()).toBe('token-1');
    expect(tokens.current()).toBe('token-1');
    await new Promise((resolve) => setImmediate(resolve));

    expect(provider.requests).toHaveLength(2);
    expect(tokens.current()).toBe('token-2');
  });

  it('authenticates with a token at most one slot refresh past its renewal age when the slot refresher reads it', async () => {
    const provider = new CountingTokenProvider();
    const clock = new FixedClock(new Date('2026-01-15T12:00:00.000Z'));
    const tokens = new ValkeyClusterTokens({ provider, request }, clock);
    const issuedAt = new Map<string, number>();
    const refreshMs = 60_000;
    issuedAt.set(await tokens.next(), clock.now().getTime());
    let oldest = 0;

    for (let read = 0; read < 30; read += 1) {
      clock.advance(refreshMs);
      const token = tokens.current() ?? '';
      oldest = Math.max(
        oldest,
        clock.now().getTime() - (issuedAt.get(token) ?? 0),
      );
      await new Promise((resolve) => setImmediate(resolve));
      const newest = `token-${provider.requests.length}`;
      if (!issuedAt.has(newest)) {
        issuedAt.set(newest, clock.now().getTime());
      }
    }

    expect(provider.requests.length).toBeGreaterThan(1);
    expect(oldest).toBeLessThanOrEqual(
      ValkeyClusterTokens.RENEW_AFTER_MS + refreshMs,
    );
  });

  it('keeps the newest token when a background renewal fails', async () => {
    const clock = new FixedClock(new Date('2026-01-15T12:00:00.000Z'));
    let calls = 0;
    const flaky = new (class extends ValkeyAuthTokenProvider {
      async token(): Promise<string> {
        calls += 1;
        if (calls > 1) {
          throw new Error('no credentials');
        }
        return 'token-1';
      }
    })();
    const tokens = new ValkeyClusterTokens({ provider: flaky, request }, clock);
    await tokens.next();
    clock.advance(ValkeyClusterTokens.RENEW_AFTER_MS);

    expect(tokens.current()).toBe('token-1');
    await new Promise((resolve) => setImmediate(resolve));
    expect(tokens.current()).toBe('token-1');
    expect(calls).toBe(3);
  });
});
