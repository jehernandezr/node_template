import type { Clock, IdGenerator } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import type { StreamPrincipal } from '../auth/stream-principal.ts';
import type { StreamRevocations } from '../auth/stream-revocations.ts';
import type { PresenceTracker } from '../presence/presence-tracker.ts';
import type { RealtimeStream } from '../stream/realtime-stream.ts';
import type { FrameSink } from './frame-sink.ts';
import { RealtimeConnection } from './realtime-connection.ts';
import { RealtimeSession } from './realtime-session.ts';

/** Opens the transports' connections and closes them all on shutdown. */
export class RealtimeConnections {
  private readonly open = new Map<string, RealtimeConnection>();

  constructor(
    private readonly stream: RealtimeStream,
    private readonly presence: PresenceTracker,
    private readonly revocations: StreamRevocations,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
    private readonly heartbeatMs: number,
    private readonly maxConnections = 0,
  ) {}

  /**
   * Whether the instance takes one more connection. The check comes before the connection opens, so a burst of
   * concurrent handshakes can go a few connections past the limit.
   * @returns False once `maxConnections` connections are open; always true when the limit is `0`.
   */
  accepting(): boolean {
    return this.maxConnections === 0 || this.open.size < this.maxConnections;
  }

  /**
   * Delivers what is pending since `lastEventId` and leaves the connection listening until the session expires.
   * @param principal Principal of the stream.
   * @param sink Where frames are written.
   * @param lastEventId Last frame the client received.
   * @returns The open connection.
   */
  async connect(
    principal: StreamPrincipal,
    sink: FrameSink,
    lastEventId: string | undefined,
  ): Promise<RealtimeConnection> {
    const openedAt = this.clock.now();
    const connection = new RealtimeConnection(
      this.ids.next().toString(),
      new RealtimeSession(
        this.stream,
        principal,
        sink,
        lastEventId,
        this.logger,
      ),
      sink,
      this.presence,
      this.revocations,
      openedAt,
      this.logger,
    );
    this.open.set(connection.id, connection);
    connection.whenClosed(() => this.open.delete(connection.id));
    const closeInMs = principal.sessionExpiresAt * 1000 - openedAt.getTime();
    await connection.start(this.heartbeatMs, closeInMs);
    return connection;
  }

  /** Number of open connections. */
  get size(): number {
    return this.open.size;
  }

  /** Closes every open connection, on shutdown. */
  async closeAll(): Promise<void> {
    await Promise.all([...this.open.values()].map((c) => c.close()));
  }
}
