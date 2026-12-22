import { PlatformErrorCode } from '@contracts/platform';
import { request } from 'node:http';
import { InMemoryAuthState } from '@platform/auth/test-utils';
import {
  Eventually,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { io } from 'socket.io-client';
import { AuthStateStreamRevocations } from '../auth/auth-state-stream-revocations.ts';
import { BearerStreamAuthenticator } from '../auth/bearer-stream-authenticator.ts';
import { StreamRevocations } from '../auth/stream-revocations.ts';
import { InMemoryPresenceTracker } from '../presence/in-memory-presence-tracker.ts';
import { realtimeConfigSchema } from '../realtime.config.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { SocketIoTransport } from '../socket-io/socket-io-transport.ts';
import { SseTransport } from '../sse/sse-transport.ts';
import { InMemoryRealtimeStream } from '../stream/in-memory-realtime-stream.ts';
import type { StreamUnsubscribe } from '../stream/realtime-stream.ts';
import {
  RealtimeTestAuth,
  RecordingSink,
  TestRealtimeHost,
} from './utils/index.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const HEARTBEAT_MS = 60_000;
const SHORT_HEARTBEAT_MS = 20;
const WAIT_MS = 5000;
const SSE_PATH = '/stream';
const NAMESPACE = '/notifications';
const USER = RealtimeTestAuth.USER_ID;
const principal = {
  userId: USER,
  tenantId: RealtimeTestAuth.TENANT_ID,
  homeTenantId: RealtimeTestAuth.HOME_TENANT_ID,
  sessionId: RealtimeTestAuth.SESSION_ID,
  sessionExpiresAt: 4_102_444_800,
};

class UnreachableStream extends InMemoryRealtimeStream {
  override async subscribe(): Promise<StreamUnsubscribe> {
    throw new Error('stream unreachable');
  }
}

/** Holds back the catch-up until the test releases it. */
class HeldStream extends InMemoryRealtimeStream {
  release: () => void = () => undefined;
  private readonly held = new Promise<void>((resolve) => {
    this.release = resolve;
  });

  override async resumePoint(
    channel: string,
    lastEventId: string | undefined,
  ): Promise<string | null> {
    await this.held;
    return super.resumePoint(channel, lastEventId);
  }
}

/** Answers each revocation check from a script: `fail` throws, `open` reports no revocation. */
class ScriptedRevocations extends StreamRevocations {
  checks = 0;

  constructor(private readonly script: ReadonlyArray<'fail' | 'open'>) {
    super();
  }

  override async revokedSince(): Promise<boolean> {
    const answer = this.script[this.checks] ?? 'open';
    this.checks += 1;
    if (answer === 'fail') {
      throw new Error('revocation state unreachable');
    }
    return false;
  }
}

const connectionsOver = (
  stream: InMemoryRealtimeStream,
  presence: InMemoryPresenceTracker,
  state = new InMemoryAuthState(),
  heartbeatMs = HEARTBEAT_MS,
) =>
  connectionsWith(
    stream,
    presence,
    new AuthStateStreamRevocations(state),
    heartbeatMs,
  );

const connectionsWith = (
  stream: InMemoryRealtimeStream,
  presence: InMemoryPresenceTracker,
  revocations: StreamRevocations,
  heartbeatMs: number,
  maxConnections = 0,
) =>
  new RealtimeConnections(
    stream,
    presence,
    revocations,
    new SequentialIdGenerator(),
    new FixedClock(),
    new RecordingLogger(),
    heartbeatMs,
    maxConnections,
  );

const NOW_SECONDS = Math.floor(new FixedClock().now().getTime() / 1000);

describe('RealtimeConnections', () => {
  it('closes a connection whose stream cannot be opened and stops announcing its user', async () => {
    const presence = new InMemoryPresenceTracker(new FixedClock());
    const connections = connectionsOver(new UnreachableStream(), presence);
    const sink = new RecordingSink();

    await expect(
      connections.connect(principal, sink, undefined),
    ).rejects.toThrow('stream unreachable');

    expect(connections.size).toBe(0);
    expect(sink.closed).toBe(true);
    await expect(presence.isOnline(USER)).resolves.toBe(false);
  });

  describe('heartbeat', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('sends a keep-alive frame every 20 s with the default configuration', async () => {
      jest.useFakeTimers();
      const connections = connectionsOver(
        new InMemoryRealtimeStream(),
        new InMemoryPresenceTracker(new FixedClock()),
        new InMemoryAuthState(),
        realtimeConfigSchema.parse({}).REALTIME_HEARTBEAT,
      );
      const sink = new RecordingSink();
      await connections.connect(principal, sink, undefined);

      await jest.advanceTimersByTimeAsync(19_999);
      expect(sink.keepAlives).toBe(0);
      await jest.advanceTimersByTimeAsync(1);
      expect(sink.keepAlives).toBe(1);
      await jest.advanceTimersByTimeAsync(20_000);
      expect(sink.keepAlives).toBe(2);

      await connections.closeAll();
    });

    it('ends the connection once a session lasting longer than the longest timer expires', async () => {
      jest.useFakeTimers({ now: 0 });
      const longest = 2 ** 31 - 1;
      const connections = connectionsOver(
        new InMemoryRealtimeStream(),
        new InMemoryPresenceTracker(new FixedClock()),
        new InMemoryAuthState(),
        longest,
      );
      const sink = new RecordingSink();
      await connections.connect(
        { ...principal, sessionExpiresAt: NOW_SECONDS + (2 * longest) / 1000 },
        sink,
        undefined,
      );

      await jest.advanceTimersByTimeAsync(longest);
      expect(sink.closed).toBe(false);
      await jest.advanceTimersByTimeAsync(longest);
      expect(sink.closed).toBe(true);
      expect(connections.size).toBe(0);
    });
  });

  describe('when the revocation state cannot be read', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    const open = async (revocations: ScriptedRevocations) => {
      jest.useFakeTimers();
      const connections = connectionsWith(
        new InMemoryRealtimeStream(),
        new InMemoryPresenceTracker(new FixedClock()),
        revocations,
        HEARTBEAT_MS,
      );
      const sink = new RecordingSink();
      await connections.connect(principal, sink, undefined);
      return { connections, sink };
    };

    it('keeps the connection after one failed check and closes it after the second in a row', async () => {
      const { connections, sink } = await open(
        new ScriptedRevocations(['fail', 'fail']),
      );

      await jest.advanceTimersByTimeAsync(HEARTBEAT_MS);
      expect(sink.closed).toBe(false);
      expect(sink.keepAlives).toBe(1);
      await jest.advanceTimersByTimeAsync(HEARTBEAT_MS);

      expect(sink.closed).toBe(true);
      expect(sink.keepAlives).toBe(1);
      expect(connections.size).toBe(0);
    });

    it('starts the count again after a check that succeeds', async () => {
      const revocations = new ScriptedRevocations(['fail', 'open', 'fail']);
      const { connections, sink } = await open(revocations);

      await jest.advanceTimersByTimeAsync(4 * HEARTBEAT_MS);

      expect(revocations.checks).toBe(4);
      expect(sink.closed).toBe(false);
      expect(sink.keepAlives).toBe(4);
      await connections.closeAll();
    });
  });

  describe('when identity revokes the tokens of a tenant', () => {
    it('closes the open connections of that tenant on the next heartbeat', async () => {
      const presence = new InMemoryPresenceTracker(new FixedClock());
      const state = new InMemoryAuthState();
      const connections = connectionsOver(
        new InMemoryRealtimeStream(),
        presence,
        state,
        SHORT_HEARTBEAT_MS,
      );
      const sink = new RecordingSink();
      await connections.connect(principal, sink, undefined);

      await state.setTenantEpoch(RealtimeTestAuth.TENANT_ID, {
        revokedBefore: NOW_SECONDS + 1,
        suspended: false,
      });

      await Eventually.until(() => sink.closed, WAIT_MS);
      expect(connections.size).toBe(0);
      await expect(presence.isOnline(USER)).resolves.toBe(false);
    });

    it('keeps the connections of other tenants open', async () => {
      const state = new InMemoryAuthState();
      const connections = connectionsOver(
        new InMemoryRealtimeStream(),
        new InMemoryPresenceTracker(new FixedClock()),
        state,
        SHORT_HEARTBEAT_MS,
      );
      const sink = new RecordingSink();
      await connections.connect(principal, sink, undefined);

      await state.setTenantEpoch(RealtimeTestAuth.HOME_TENANT_ID, {
        revokedBefore: NOW_SECONDS + 1,
        suspended: true,
      });
      await Eventually.until(() => sink.keepAlives >= 3, WAIT_MS);

      expect(sink.closed).toBe(false);
      expect(connections.size).toBe(1);
      await connections.closeAll();
    });
  });

  describe('over SSE', () => {
    const host = new TestRealtimeHost();
    const stream = new HeldStream();
    const presence = new InMemoryPresenceTracker(new FixedClock());
    const connections = connectionsOver(stream, presence);
    let clientLeft = false;

    beforeAll(async () => {
      const auth = await RealtimeTestAuth.create();
      new SseTransport(
        connections,
        new BearerStreamAuthenticator(auth.verifier),
        SSE_PATH,
      ).attach(host);
      await host.listen();
      host.server.once('connection', (socket) =>
        socket.once('close', () => {
          clientLeft = true;
        }),
      );
      const cut = request(`${host.url()}${SSE_PATH}`, {
        headers: { Authorization: `Bearer ${auth.token()}` },
      });
      cut.on('error', () => undefined);
      cut.end();
      await Eventually.until(() => connections.size === 1);
      cut.destroy();
    });

    afterAll(async () => {
      await connections.closeAll();
      await host.close();
    });

    it('closes the connection of a client that left before it caught up', async () => {
      await Eventually.until(() => clientLeft);
      stream.release();

      await Eventually.until(() => connections.size === 0);
      await expect(presence.isOnline(USER)).resolves.toBe(false);
    });
  });

  describe('over Socket.IO', () => {
    const host = new TestRealtimeHost();
    const stream = new HeldStream();
    const presence = new InMemoryPresenceTracker(new FixedClock());
    const connections = connectionsOver(stream, presence);
    let transport: SocketIoTransport;
    let clientLeft = false;

    beforeAll(async () => {
      const auth = await RealtimeTestAuth.create();
      transport = new SocketIoTransport(
        connections,
        new BearerStreamAuthenticator(auth.verifier),
        { namespace: NAMESPACE, allowedOrigins: [] },
      );
      transport.attach(host);
      await host.listen();
      host.server.once('connection', (socket) =>
        socket.once('close', () => {
          clientLeft = true;
        }),
      );
      const cut = io(`${host.url()}${NAMESPACE}`, {
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        auth: { token: auth.token() },
      });
      await Eventually.until(() => connections.size === 1, WAIT_MS);
      cut.disconnect();
    });

    afterAll(async () => {
      await transport.close();
      await host.close();
    });

    it('closes the connection of a client that left before it caught up', async () => {
      await Eventually.until(() => clientLeft, WAIT_MS);
      stream.release();

      await Eventually.until(() => connections.size === 0, WAIT_MS);
      await expect(presence.isOnline(USER)).resolves.toBe(false);
    });
  });

  describe('when the instance holds as many connections as it allows', () => {
    const host = new TestRealtimeHost();
    const connections = connectionsWith(
      new InMemoryRealtimeStream(),
      new InMemoryPresenceTracker(new FixedClock()),
      new AuthStateStreamRevocations(new InMemoryAuthState()),
      HEARTBEAT_MS,
      1,
    );
    let token: string;
    let transport: SocketIoTransport;

    beforeAll(async () => {
      const auth = await RealtimeTestAuth.create();
      token = auth.token();
      const authenticator = new BearerStreamAuthenticator(auth.verifier);
      new SseTransport(connections, authenticator, SSE_PATH).attach(host);
      transport = new SocketIoTransport(connections, authenticator, {
        namespace: NAMESPACE,
        allowedOrigins: [],
      });
      transport.attach(host);
      await host.listen();
      await connections.connect(principal, new RecordingSink(), undefined);
    });

    afterAll(async () => {
      await transport.close();
      await host.close();
    });

    it('stops accepting once the limit is reached', () => {
      expect(connections.accepting()).toBe(false);
    });

    it('refuses an SSE stream with 503 and Retry-After', async () => {
      const response = await fetch(`${host.url()}${SSE_PATH}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('5');
      await expect(response.json()).resolves.toMatchObject({
        code: PlatformErrorCode.ResilienceOverloaded,
      });
    });

    it('refuses a Socket.IO handshake with a 503 in the error data', async () => {
      const socket = io(`${host.url()}${NAMESPACE}`, {
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        auth: { token },
      });

      const error = await new Promise<{ data?: unknown }>((resolve) =>
        socket.once('connect_error', resolve),
      );
      socket.disconnect();

      expect(error.data).toMatchObject({
        status: 503,
        code: PlatformErrorCode.ResilienceOverloaded,
      });
    });
  });
});
