import {
  ApiKeyEnvironment,
  AuthStateKey,
  CachedAuthStateReader,
  RevocationReason,
  RevokedSessionRegistry,
  type Epoch,
} from '@platform/auth';
import { AsyncBatches } from './utils/async-batches.ts';
import { runAuthStateContract } from '@platform/auth/test-utils';
import { BloomFilter, InMemoryAsyncBloomFilter } from '@platform/bloom';
import {
  ContainerRuntime,
  Eventually,
  FixedClock,
} from '@platform/kernel/test-utils';
import { AuthValkeyUsers } from './utils/auth-valkey-users.ts';
import { UserConnectionOpener } from './utils/user-connection-opener.ts';
import {
  ConnectionCutRunner,
  ValkeyExecutors,
  ValkeyTestServer,
} from '../../__tests__/utils/index.ts';
import { ValkeyAuthRevocationFeed } from '../valkey-auth-revocation-feed.ts';
import { ValkeyAuthStateReader } from '../valkey-auth-state-reader.ts';
import { ValkeyAuthStateWriter } from '../valkey-auth-state-writer.ts';
import { ValkeySubscriberSource } from '../../valkey-subscriber-source.ts';

jest.setTimeout(60_000);

const runtime = new ContainerRuntime(process.env);
const EPOCH: Epoch = { revokedBefore: 1_700_000_000, suspended: false };

runtime.describeIfAvailable('Valkey auth state against a real server', () => {
  const server = new ValkeyTestServer('identity');
  let users: AuthValkeyUsers;

  beforeAll(() => server.start(), 300_000);
  afterAll(() => server.stop());
  beforeEach(() => server.flush());

  beforeEach(async () => {
    users = new AuthValkeyUsers(server);
    await users.create();
  });

  afterEach(() => users.close());

  function stores(clock = new FixedClock()): {
    reader: ValkeyAuthStateReader;
    writer: ValkeyAuthStateWriter;
    feed: ValkeyAuthRevocationFeed;
  } {
    return {
      reader: new ValkeyAuthStateReader(
        ValkeyExecutors.over(users.readerClient()),
        clock,
      ),
      writer: new ValkeyAuthStateWriter(
        ValkeyExecutors.over(users.writerClient()),
        clock,
      ),
      feed: new ValkeyAuthRevocationFeed(
        new ValkeySubscriberSource(
          new UserConnectionOpener(() => users.readerClient()),
        ),
      ),
    };
  }

  runAuthStateContract('ValkeyAuthState', () => {
    const { reader, writer, feed } = stores();
    return { reader, writer, feed };
  });

  describe('users and ACL', () => {
    it('lets the reader read auth keys and refuses writes', async () => {
      const reader = users.readerClient();

      await expect(reader.call('GET', 'auth:revoked:x')).resolves.toBeNull();
      await expect(reader.call('SET', 'auth:revoked:x', '1')).rejects.toThrow(
        /NOPERM/,
      );
    });

    it('lets the reader subscribe to the revocations channel only', async () => {
      const reader = users.readerClient();

      await expect(reader.subscribe('auth:revocations')).resolves.toBeDefined();
      await expect(reader.subscribe('auth:other')).rejects.toThrow(/NOPERM/);
    });

    it('refuses the reader a publish on another channel', async () => {
      await expect(
        users.readerClient().call('PUBLISH', 'auth:other', 'x'),
      ).rejects.toThrow(/NOPERM/);
    });

    it('lets the writer set auth keys and publish', async () => {
      const writer = users.writerClient();

      await expect(
        writer.call('SET', 'auth:epoch:user:u1', '{}'),
      ).resolves.toBe('OK');
      await expect(
        writer.call('PUBLISH', 'auth:revocations', 's'),
      ).resolves.toBeDefined();
    });
  });

  describe('revocation lifecycle', () => {
    it('stops reporting a session once its revocation expires and drops it from the index', async () => {
      const clock = new FixedClock();
      const { reader, writer } = stores(clock);

      await writer.revokeSession('short', 1_500, RevocationReason.Logout);
      expect(await reader.isSessionRevoked('short')).toBe(true);

      await Eventually.until(
        async () => !(await reader.isSessionRevoked('short')),
        10_000,
      );
      clock.advance(1_500);
      const sessions = (
        await AsyncBatches.collect(reader.revokedSessionIds())
      ).flat();
      expect(sessions).not.toContain('short');

      await writer.revokeSession('long', 60_000, RevocationReason.Logout);
      expect(
        await server.superuser.call(
          'ZSCORE',
          AuthStateKey.REVOKED_INDEX,
          'short',
        ),
      ).toBeNull();
    });

    it('returns every session of a large index', async () => {
      const { reader } = stores();
      const expiresAt = new FixedClock().now().getTime() + 60_000;
      const args = Array.from({ length: 2500 }, (_, index) => [
        String(expiresAt),
        `session-${index}`,
      ]).flat();
      await server.superuser.call('ZADD', AuthStateKey.REVOKED_INDEX, ...args);

      const sessions = new Set(
        (await AsyncBatches.collect(reader.revokedSessionIds())).flat(),
      );

      expect(sessions.size).toBe(2500);
    });

    it('delivers through the feed to a reader connection what the writer revokes', async () => {
      const { writer, feed } = stores();
      const seen: string[] = [];
      const stop = await feed.subscribe((sessionId) => {
        seen.push(sessionId);
      });

      await writer.revokeSession('via-feed', 60_000, RevocationReason.Logout);
      await Eventually.until(() => seen.includes('via-feed'), 5_000);

      await stop();
    });
  });

  describe('API key entries', () => {
    it('stores an API key entry with its lifetime even when the connection drops right after the first command', async () => {
      const writer = new ValkeyAuthStateWriter(
        ValkeyExecutors.over(new ConnectionCutRunner(users.writerClient())),
        new FixedClock(),
      );

      await writer
        .putApiKey('abcd1234', 'e'.repeat(64), {
          apiKeyId: 'key-1',
          serviceAccountId: 'service-1',
          tenantId: 'tenant-1',
          environment: ApiKeyEnvironment.Live,
          permissions: [],
        })
        .catch(() => undefined);

      const ttl = Number(
        await server.superuser.call('PTTL', AuthStateKey.apiKey('abcd1234')),
      );
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(ValkeyAuthStateWriter.API_KEY_TTL_MS);
    });
  });

  describe('local cache when Valkey goes away', () => {
    it('serves a fresh epoch after the connection drops and fails closed once it expires', async () => {
      const { writer } = stores();
      await writer.setUserEpoch('u1', EPOCH);
      const client = users.readerClient();
      const clock = new FixedClock();
      const cached = new CachedAuthStateReader(
        new ValkeyAuthStateReader(
          ValkeyExecutors.over(client),
          new FixedClock(),
        ),
        new RevokedSessionRegistry(
          new InMemoryAsyncBloomFilter(
            BloomFilter.create({ expectedItems: 1000 }),
          ),
        ),
        clock,
        { ttlMs: 5000, maxEntries: 100 },
      );
      expect(await cached.userEpoch('u1')).toEqual(EPOCH);

      client.disconnect();

      expect(await cached.userEpoch('u1')).toEqual(EPOCH);
      clock.advance(10_000);
      await expect(cached.userEpoch('u1')).rejects.toMatchObject({
        code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
      });
      await expect(cached.userEpoch('u2')).rejects.toMatchObject({
        code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
      });
    });
  });
});
