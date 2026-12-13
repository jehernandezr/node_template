import {
  ContainerRuntime,
  Eventually,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { SystemClock } from '@platform/kernel';
import { Valkey } from 'iovalkey';
import {
  AuthStateStreamRevocations,
  BearerStreamAuthenticator,
  RealtimeConnections,
  RealtimePublisher,
  SocketIoTransport,
  SseFrameEncoder,
  SseTransport,
  type RealtimeTransport,
} from '@platform/realtime';
import {
  RealtimeClients,
  RealtimeTestAuth,
  runPresenceTrackerContract,
  runRealtimeStreamContract,
  runTransportReconnectionContract,
  TestRealtimeHost,
  type MountedTransports,
} from '@platform/realtime/test-utils';
import { ValkeyAuthStateReader } from '../auth/valkey-auth-state-reader.ts';
import { ValkeyPresenceTracker } from '../realtime/valkey-presence-tracker.ts';
import { ValkeyRealtimeStream } from '../realtime/valkey-realtime-stream.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeySubscriberSource } from '../valkey-subscriber-source.ts';
import {
  ValkeyExecutors,
  ValkeyOutage,
  ValkeyTestServer,
} from './utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const PREFIX = 'notifications';
const SSE_PATH = '/v1/notifications/stream';
const NAMESPACE = '/notifications';
const HEARTBEAT_MS = 60_000;
const SHORT_HEARTBEAT_MS = 100;
const REVOCATION_TIMEOUT_MS = 500;
const STREAM_CLOSE_MS = 30_000;

/** A process that serves connections: its server, its Valkey connection and its transports. */
class RealtimeInstance {
  readonly host = new TestRealtimeHost();
  private readonly keyspace = new ValkeyKeyspace(PREFIX);
  private subscribers: ValkeySubscriberSource | undefined;
  private transports: RealtimeTransport[] = [];
  stream!: ValkeyRealtimeStream;
  presence!: ValkeyPresenceTracker;

  constructor(private readonly server: ValkeyTestServer) {}

  async start(auth: RealtimeTestAuth): Promise<void> {
    const executor = ValkeyExecutors.over(this.server.connect());
    this.subscribers = new ValkeySubscriberSource({
      create: async () => {
        const client = this.server.connect();
        await client.connect();
        return client;
      },
    });
    this.stream = new ValkeyRealtimeStream(
      executor,
      this.subscribers,
      this.keyspace,
      { retained: 100, ttlMs: 60_000 },
    );
    this.presence = new ValkeyPresenceTracker(
      executor,
      this.keyspace,
      new SystemClock(),
    );
    const connections = new RealtimeConnections(
      this.stream,
      this.presence,
      new AuthStateStreamRevocations(auth.state),
      new SequentialIdGenerator(),
      new SystemClock(),
      new RecordingLogger(),
      HEARTBEAT_MS,
    );
    const authenticator = new BearerStreamAuthenticator(auth.verifier);
    this.transports = [
      new SseTransport(connections, authenticator, SSE_PATH),
      new SocketIoTransport(connections, authenticator, {
        namespace: NAMESPACE,
        allowedOrigins: [],
      }),
    ];
    this.transports.forEach((transport) => transport.attach(this.host));
    await this.host.listen();
  }

  async stop(): Promise<void> {
    await Promise.all(this.transports.map((transport) => transport.close()));
    await this.host.close();
    await this.subscribers?.close();
  }
}

new ContainerRuntime(process.env).describeIfAvailable(
  'realtime over Valkey',
  () => {
    jest.setTimeout(120_000);
    const server = new ValkeyTestServer(PREFIX);

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    describe('ports', () => {
      const subscribers: ValkeySubscriberSource[] = [];

      afterAll(async () => {
        await Promise.all(subscribers.map((source) => source.close()));
      });

      runRealtimeStreamContract(
        'ValkeyRealtimeStream',
        () => {
          const source = new ValkeySubscriberSource({
            create: async () => {
              const client = server.connect();
              await client.connect();
              return client;
            },
          });
          subscribers.push(source);
          return new ValkeyRealtimeStream(
            ValkeyExecutors.over(server.connect()),
            source,
            new ValkeyKeyspace(PREFIX),
            { retained: 100, ttlMs: 60_000 },
          );
        },
        { futureId: '9999999999999-0' },
      );

      runPresenceTrackerContract('ValkeyPresenceTracker', () => {
        const clock = new FixedClock();
        return {
          tracker: new ValkeyPresenceTracker(
            ValkeyExecutors.over(server.connect()),
            new ValkeyKeyspace(PREFIX),
            clock,
          ),
          advance: (ms) => clock.advance(ms),
        };
      });
    });

    describe('resuming from an instant', () => {
      const source = new ValkeySubscriberSource({
        create: async () => {
          const client = server.connect();
          await client.connect();
          return client;
        },
      });

      afterAll(async () => {
        await source.close();
      });

      it('resumes from a millisecond id, so a client gets the frames appended since that instant', async () => {
        const stream = new ValkeyRealtimeStream(
          ValkeyExecutors.over(server.connect()),
          source,
          new ValkeyKeyspace(PREFIX),
          { retained: 100, ttlMs: 60_000 },
        );
        const channel = 'user-resume-from-instant';
        const before = await stream.append(channel, {
          type: 'before',
          data: {},
        });
        const since = `${Number(before.split('-')[0]) + 1}-0`;
        await new Promise((resolve) => setTimeout(resolve, 20));
        const after = await stream.append(channel, { type: 'after', data: {} });

        const point = await stream.resumePoint(channel, since);
        const frames = await stream.readAfter(channel, point, 10);

        expect(point).toBe(since);
        expect(frames).toEqual([{ id: after, type: 'after', data: {} }]);
      });
    });

    describe('an open stream whose revocation state goes down while its stream stays up', () => {
      const host = new TestRealtimeHost();
      const outage = new ValkeyOutage(() => ({
        host: server.host,
        port: server.port,
      }));
      let subscribers: ValkeySubscriberSource;
      let revocationClient: Valkey;
      let connections: RealtimeConnections;
      let auth: RealtimeTestAuth;

      beforeAll(async () => {
        await outage.start();
        const proxy = outage.environment();
        revocationClient = new Valkey({
          host: proxy['VALKEY_HOST'],
          port: Number(proxy['VALKEY_PORT']),
          commandTimeout: REVOCATION_TIMEOUT_MS,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          lazyConnect: true,
        });
        revocationClient.on('error', () => undefined);
        await revocationClient.connect();
        subscribers = new ValkeySubscriberSource({
          create: async () => {
            const client = server.connect();
            await client.connect();
            return client;
          },
        });
        const executor = ValkeyExecutors.over(server.connect());
        const keyspace = new ValkeyKeyspace(PREFIX);
        connections = new RealtimeConnections(
          new ValkeyRealtimeStream(executor, subscribers, keyspace, {
            retained: 100,
            ttlMs: 60_000,
          }),
          new ValkeyPresenceTracker(executor, keyspace, new SystemClock()),
          new AuthStateStreamRevocations(
            new ValkeyAuthStateReader(
              ValkeyExecutors.over(revocationClient),
              new SystemClock(),
            ),
          ),
          new SequentialIdGenerator(),
          new SystemClock(),
          new RecordingLogger(),
          SHORT_HEARTBEAT_MS,
        );
        auth = await RealtimeTestAuth.create();
        new SseTransport(
          connections,
          new BearerStreamAuthenticator(auth.verifier),
          SSE_PATH,
        ).attach(host);
        await host.listen();
      });

      afterAll(async () => {
        await connections.closeAll();
        await host.close();
        await subscribers.close();
        revocationClient.disconnect();
        await outage.stop();
      });

      it('keeps the stream through healthy checks and closes it once the checks fail', async () => {
        const response = await fetch(`${host.url()}${SSE_PATH}`, {
          headers: { Authorization: `Bearer ${auth.token()}` },
        });
        const reader = response.body?.getReader();
        if (reader === undefined) {
          throw new Error(`the stream did not open: ${response.status}`);
        }
        const decoder = new TextDecoder();
        let received = '';
        const keepAlives = (): number =>
          received.split(SseFrameEncoder.keepAlive()).length - 1;
        while (keepAlives() < 2) {
          received += decoder.decode((await reader.read()).value);
        }

        outage.begin();
        let ended = false;
        await Eventually.until(async () => {
          ended = (await reader.read()).done;
          return ended;
        }, STREAM_CLOSE_MS);

        await Eventually.until(() => connections.size === 0, STREAM_CLOSE_MS);

        expect(ended).toBe(true);
      });
    });

    describe('two instances sharing the stream', () => {
      const first = new RealtimeInstance(server);
      const second = new RealtimeInstance(server);
      let mounted: MountedTransports;

      beforeAll(async () => {
        const auth = await RealtimeTestAuth.create();
        await first.start(auth);
        await second.start(auth);
        mounted = {
          auth,
          baseUrl: first.host.url(),
          resumeUrl: second.host.url(),
          publisher: new RealtimePublisher(
            first.stream,
            first.presence,
            new RecordingLogger(),
          ),
          presence: first.presence,
        };
      });

      afterAll(async () => {
        await first.stop();
        await second.stop();
      });

      runTransportReconnectionContract(
        'SseTransport',
        () => mounted,
        RealtimeClients.sse(SSE_PATH),
      );

      runTransportReconnectionContract(
        'SocketIoTransport',
        () => mounted,
        RealtimeClients.socketIo(NAMESPACE),
      );
    });
  },
);
