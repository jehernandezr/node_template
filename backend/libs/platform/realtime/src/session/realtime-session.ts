import type { LoggerPort } from '@platform/observability';
import type { StreamPrincipal } from '../auth/stream-principal.ts';
import { RealtimeFrames, type StoredFrame } from '../stream/realtime-frame.ts';
import { RealtimeTopics } from '../stream/realtime-topics.ts';
import type {
  RealtimeStream,
  StreamUnsubscribe,
} from '../stream/realtime-stream.ts';
import type { FrameSink } from './frame-sink.ts';

/**
 * An open connection of a user. It first delivers what was missed since `lastEventId` and then each
 * new frame of the channel, always in order and without repeats: each read starts from the id of the last one delivered.
 * A frame with `closesSession` equal to the connection's session is delivered and closes the connection. If the stream
 * fails midway through delivery, the session is closed: the client reconnects with the id of the last frame received
 * and loses none. A session on a broadcast topic reads the topic's channel from its end, marks each frame with the
 * topic and never closes on `closesSession`, which only the user's own channel carries.
 */
export class RealtimeSession {
  /** Frames per read: bounds the memory of a reconnection that comes back after a long time. */
  private static readonly BATCH = 100;

  private lastId: string | null = null;
  private unsubscribe: StreamUnsubscribe | null = null;
  private draining: Promise<void> = Promise.resolve();
  private closed = false;

  constructor(
    private readonly stream: RealtimeStream,
    readonly principal: StreamPrincipal,
    private readonly sink: FrameSink,
    private readonly lastEventId: string | undefined,
    private readonly logger: LoggerPort,
    private readonly topic: string | null = null,
  ) {}

  /** Channel the session reads: the user's, or the topic's inside the user's tenant. */
  get channel(): string {
    return this.topic === null
      ? this.principal.userId
      : RealtimeTopics.channelOf(this.principal.tenantId, this.topic);
  }

  /**
   * Subscribes, tells the sink it is ready and delivers what is pending. Without `lastEventId`, or with one that is not
   * from the stream, the session starts at the end: the API already provides what came before.
   */
  async open(): Promise<void> {
    await this.subscribe();
    this.sink.ready();
    await this.flush();
  }

  /**
   * Finds where to resume and subscribes to the channel, without delivering yet. A connection with topics subscribes
   * every session before it tells the sink it is ready, so no frame sent after the client sees ready is missed.
   */
  async subscribe(): Promise<void> {
    this.lastId = await this.stream.resumePoint(this.channel, this.lastEventId);
    this.unsubscribe = await this.stream.subscribe(this.channel, () => {
      this.catchUp();
    });
  }

  /** Delivers what is pending since the resume point and waits until it is written. */
  async flush(): Promise<void> {
    this.catchUp();
    await this.draining;
  }

  /**
   * Reads what is pending; the calls are chained so the same frame is not delivered twice. The chain is never
   * left rejected: it is called by notices and heartbeats that nobody awaits.
   */
  catchUp(): void {
    this.draining = this.draining
      .then(() => this.drain())
      .catch((error: unknown) => this.fail(error));
  }

  /** Unsubscribes from the stream. */
  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    try {
      await this.unsubscribe?.();
    } finally {
      this.sink.close();
    }
  }

  private async drain(): Promise<void> {
    while (!this.closed) {
      const frames = await this.stream.readAfter(
        this.channel,
        this.lastId,
        RealtimeSession.BATCH,
      );
      for (const frame of frames) {
        await this.deliver(frame);
        if (this.closed) {
          return;
        }
      }
      if (frames.length < RealtimeSession.BATCH) {
        return;
      }
    }
  }

  /**
   * Without Valkey the subscription is not canceled either; a notice that arrives later finds the session closed.
   */
  private async fail(error: unknown): Promise<void> {
    this.logger.warn('realtime delivery failed', {
      channel: this.channel,
      error: error instanceof Error ? error.message : String(error),
    });
    await this.close().catch(() => undefined);
  }

  private async deliver(frame: StoredFrame): Promise<void> {
    this.lastId = frame.id;
    if (this.topic !== null) {
      this.sink.send({
        id: frame.id,
        type: frame.type,
        data: frame.data,
        topic: this.topic,
      });
      return;
    }
    this.sink.send(frame);
    if (
      frame.closesSession === this.principal.sessionId ||
      frame.closesSession === RealtimeFrames.ALL_SESSIONS
    ) {
      await this.close();
    }
  }
}
