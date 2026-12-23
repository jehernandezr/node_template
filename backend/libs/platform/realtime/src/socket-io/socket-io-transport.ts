import type { IncomingMessage } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { StreamAuthenticator } from '../auth/stream-authenticator.ts';
import { StreamRejection } from '../auth/stream-rejection.ts';
import type { StreamPrincipal } from '../auth/stream-principal.ts';
import type { RealtimeHost } from '../realtime-host.ts';
import { RealtimeTransport } from '../realtime-transport.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { SocketSink } from './socket-sink.ts';

/** Where Socket.IO is mounted and who can open it from the browser. */
export interface SocketIoTransportOptions {
  readonly namespace: string;
  readonly allowedOrigins: readonly string[];
}

interface HandshakeAuth {
  readonly token?: unknown;
  readonly lastEventId?: unknown;
  readonly topics?: unknown;
}

interface AcceptedSocket {
  readonly principal: StreamPrincipal;
  readonly topics: readonly string[];
}

/**
 * Socket.IO with WebSocket only, so the load balancer does not need sticky sessions. The client sends
 * `auth.token` and, when reconnecting, `auth.lastEventId`: it receives what was missed from the user's stream, which
 * all instances share, regardless of which one it connects to.
 *
 * The WebSocket upgrade has no preflight and the `cors` option only sets headers, so the origin is
 * checked in the handshake: without that, a page of another origin could open the socket. A client
 * that is not a browser does not send `Origin` and passes.
 */
export class SocketIoTransport extends RealtimeTransport {
  private server: Server | null = null;

  constructor(
    private readonly connections: RealtimeConnections,
    private readonly authenticator: StreamAuthenticator,
    private readonly options: SocketIoTransportOptions,
  ) {
    super();
  }

  override attach(host: RealtimeHost): void {
    this.server = new Server(host.server, {
      transports: ['websocket'],
      serveClient: false,
      cors: { origin: [...this.options.allowedOrigins], credentials: true },
      allowRequest: (request, callback) =>
        callback(null, this.allowsOrigin(request)),
    });
    const namespace = this.server.of(this.options.namespace);
    namespace.use((socket, next) => {
      if (!this.connections.accepting()) {
        next(SocketIoTransport.refused(StreamRejection.overloaded()));
        return;
      }
      this.authenticate(socket)
        .then(async (principal) => {
          const topics = await this.connections.topicsFor(
            principal,
            (socket.handshake.auth as HandshakeAuth).topics,
          );
          if (topics instanceof StreamRejection) {
            next(SocketIoTransport.refused(topics));
            return;
          }
          socket.data = { principal, topics };
          next();
        })
        .catch((error: unknown) => next(SocketIoTransport.refusal(error)));
    });
    namespace.on('connection', (socket) => {
      this.serve(socket).catch(() => socket.disconnect(true));
    });
  }

  override async close(): Promise<void> {
    await this.connections.closeAll();
    this.server?.disconnectSockets(true);
    this.server?.engine.close();
  }

  /**
   * The `connect_error` a client receives. An authentication failure carries the status and code of its
   * `StreamRejection` in `data`, so a client tells a credential to renew (401) from a state to wait for (503). A full
   * instance refuses the handshake the same way, with a 503 `PLATFORM.RESILIENCE.OVERLOADED`, before authenticating.
   */
  private static refusal(error: unknown): Error {
    const rejection = StreamRejection.of(error);
    const refused = error instanceof Error ? error : new Error(String(error));
    if (rejection === null) {
      return refused;
    }
    return SocketIoTransport.refused(rejection);
  }

  private static refused(rejection: StreamRejection): Error {
    return Object.assign(new Error(rejection.code), {
      data: rejection.problem(),
    });
  }

  private allowsOrigin(request: IncomingMessage): boolean {
    const { origin } = request.headers;
    return origin === undefined || this.options.allowedOrigins.includes(origin);
  }

  private authenticate(socket: Socket): Promise<StreamPrincipal> {
    const auth = socket.handshake.auth as HandshakeAuth;
    return this.authenticator.authenticate({
      authorization:
        typeof auth.token === 'string'
          ? `Bearer ${auth.token}`
          : socket.handshake.headers.authorization,
    });
  }

  /**
   * A client that disconnected during the catch-up will no longer emit `disconnect`.
   */
  private async serve(socket: Socket): Promise<void> {
    const auth = socket.handshake.auth as HandshakeAuth;
    const accepted = socket.data as AcceptedSocket;
    const connection = await this.connections.connect(
      accepted.principal,
      new SocketSink(socket),
      typeof auth.lastEventId === 'string' ? auth.lastEventId : undefined,
      accepted.topics,
    );
    if (socket.disconnected) {
      await connection.close();
      return;
    }
    socket.on('disconnect', () => void connection.close());
  }
}
