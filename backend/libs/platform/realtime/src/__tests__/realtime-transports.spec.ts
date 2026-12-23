import { PlatformErrorCode } from '@contracts/platform';
import { Eventually, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AuthStateStreamRevocations } from '../auth/auth-state-stream-revocations.ts';
import { BearerStreamAuthenticator } from '../auth/bearer-stream-authenticator.ts';
import { InMemoryPresenceTracker } from '../presence/in-memory-presence-tracker.ts';
import { RealtimePublisher } from '../realtime-publisher.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { SocketIoTransport } from '../socket-io/socket-io-transport.ts';
import { SseTransport } from '../sse/sse-transport.ts';
import { InMemoryRealtimeStream } from '../stream/in-memory-realtime-stream.ts';
import {
  RealtimeClients,
  RealtimeTestAuth,
  runTransportReconnectionContract,
  SocketTestClient,
  TestRealtimeHost,
  type MountedTransports,
} from './utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';
import { SseTestClient } from './utils/sse-test-client.ts';

const SSE_PATH = '/v1/notifications/stream';
const NAMESPACE = '/notifications';
const HEARTBEAT_MS = 60_000;
const WEB_ORIGIN = 'https://app.example.com';

describe('realtime transports in one process', () => {
  const host = new TestRealtimeHost();
  const stream = new InMemoryRealtimeStream();
  let presence: InMemoryPresenceTracker;
  let connections: RealtimeConnections;
  let mounted: MountedTransports;
  let transports: Array<SseTransport | SocketIoTransport>;

  beforeAll(async () => {
    const auth = await RealtimeTestAuth.create();
    presence = new InMemoryPresenceTracker(auth.clock);
    connections = new RealtimeConnections(
      stream,
      presence,
      new AuthStateStreamRevocations(auth.state),
      new SequentialIdGenerator(),
      auth.clock,
      new RecordingLogger(),
      HEARTBEAT_MS,
    );
    const authenticator = new BearerStreamAuthenticator(auth.verifier);
    transports = [
      new SseTransport(connections, authenticator, SSE_PATH),
      new SocketIoTransport(connections, authenticator, {
        namespace: NAMESPACE,
        allowedOrigins: [WEB_ORIGIN],
      }),
    ];
    transports.forEach((transport) => transport.attach(host));
    await host.listen();
    mounted = {
      auth,
      baseUrl: host.url(),
      resumeUrl: host.url(),
      publisher: new RealtimePublisher(stream, presence, new RecordingLogger()),
      presence,
    };
  });

  afterAll(async () => {
    await Promise.all(transports.map((transport) => transport.close()));
    await host.close();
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

  it('answers 401 with a problem body to an SSE request without a token', async () => {
    const response = await fetch(`${host.url()}${SSE_PATH}`);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      code: 'PLATFORM.AUTH.UNAUTHENTICATED',
    });
  });

  describe('broadcast topics', () => {
    it('answers 400 to an SSE request with a malformed topic', async () => {
      const response = await fetch(`${host.url()}${SSE_PATH}?topics=Bad`, {
        headers: { authorization: `Bearer ${mounted.auth.token()}` },
      });

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        code: PlatformErrorCode.ValidationInvalidFormat,
      });
    });

    it('streams a topic broadcast over SSE without an event id', async () => {
      const client = new SseTestClient();
      await client.open(`${host.url()}${SSE_PATH}?topics=seats`, {
        authorization: `Bearer ${mounted.auth.token()}`,
      });

      await mounted.publisher.broadcast(RealtimeTestAuth.TENANT_ID, 'seats', {
        type: 'seat.held',
        data: { seat: 'A1' },
      });
      await Eventually.until(() => client.body.includes('seat.held'));
      client.close();

      expect(client.body).toContain(
        'event: seat.held\ndata: {"topic":"seats","data":{"seat":"A1"}}',
      );
      expect(client.frames).toEqual([]);
    });

    it('emits a topic broadcast over Socket.IO marked with the topic', async () => {
      const client = new SocketTestClient();
      await client.open(
        `${host.url()}${NAMESPACE}`,
        mounted.auth.token(),
        undefined,
        undefined,
        ['seats'],
      );

      await mounted.publisher.broadcast(RealtimeTestAuth.TENANT_ID, 'seats', {
        type: 'seat.held',
        data: { seat: 'B2' },
      });
      await Eventually.until(() => client.topicFrames.length > 0);
      client.close();

      expect(client.topicFrames).toEqual([
        { topic: 'seats', type: 'seat.held', data: { seat: 'B2' } },
      ]);
    });

    it('refuses a Socket.IO handshake with a malformed topic', async () => {
      const client = new SocketTestClient();
      await client.open(
        `${host.url()}${NAMESPACE}`,
        mounted.auth.token(),
        undefined,
        undefined,
        'Bad',
      );
      client.close();

      expect(client.connectErrorData).toMatchObject({
        code: PlatformErrorCode.ValidationInvalidFormat,
      });
    });
  });

  describe('a Socket.IO handshake from a browser', () => {
    const openFrom = async (origin: string) => {
      const client = new SocketTestClient();
      await client.open(
        `${host.url()}${NAMESPACE}`,
        mounted.auth.token(),
        undefined,
        origin,
      );
      client.close();
      return client;
    };

    it('is refused from an origin outside the allowed list', async () => {
      const client = await openFrom('https://evil.example.com');

      expect(client.connectError).toBeDefined();
    });

    it('is accepted from an allowed origin', async () => {
      const client = await openFrom(WEB_ORIGIN);

      expect(client.connectError).toBeUndefined();
    });
  });

  it('closes every open connection when the transports close', async () => {
    const client = await RealtimeClients.sse(SSE_PATH)(
      host.url(),
      mounted.auth.token(),
    );

    await connections.closeAll();

    expect(connections.size).toBe(0);
    client.close();
  });
});
