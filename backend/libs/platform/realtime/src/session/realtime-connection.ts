import type { LoggerPort } from '@platform/observability';
import { TimerScheduler } from '@platform/primitives';
import type { StreamRevocations } from '../auth/stream-revocations.ts';
import type { PresenceTracker } from '../presence/presence-tracker.ts';
import type { RealtimeSession } from './realtime-session.ts';
import type { FrameSink } from './frame-sink.ts';

/**
 * What lasts while a connection stays open: the user's presence, the keep-alive signal and the close when
 * its session expires or its tenant is revoked. Each heartbeat also rereads the stream, in case a new frame
 * notice was lost. A revocation state that cannot be read on two heartbeats in a row closes the connection,
 * so the client reconnects and gets a retryable 503 instead of a stream nobody checks.
 */
export class RealtimeConnection {
  private static readonly MAX_FAILED_CHECKS = 2;

  private cancelHeartbeat: () => void = () => undefined;
  private cancelExpiry: () => void = () => undefined;
  private failedChecks = 0;
  private closing = false;
  private onClosed: (() => void) | null = null;

  constructor(
    readonly id: string,
    private readonly session: RealtimeSession,
    private readonly topics: readonly RealtimeSession[],
    private readonly sink: FrameSink,
    private readonly presence: PresenceTracker,
    private readonly revocations: StreamRevocations,
    private readonly openedAt: Date,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Starts the heartbeat and the expiry and opens the session. If the session fails to open, the connection is
   * closed and stops being announced before the error is propagated.
   * @param heartbeatMs Interval of the heartbeat.
   * @param closeInMs Time until the token expires.
   */
  async start(heartbeatMs: number, closeInMs: number): Promise<void> {
    await this.announce(heartbeatMs);
    this.scheduleBeat(heartbeatMs);
    this.cancelExpiry = TimerScheduler.armDetached(
      closeInMs,
      () => void this.close(),
    );
    try {
      const sessions = [this.session, ...this.topics];
      await Promise.all(sessions.map((session) => session.subscribe()));
      this.sink.ready();
      await Promise.all(sessions.map((session) => session.flush()));
    } catch (error) {
      await this.close();
      throw error;
    }
  }

  /**
   * Registers a listener of the close.
   * @param listener Called once when it closes.
   */
  whenClosed(listener: () => void): void {
    this.onClosed = listener;
  }

  /** Closes the connection and its session. */
  async close(): Promise<void> {
    this.closing = true;
    this.cancelHeartbeat();
    this.cancelExpiry();
    await Promise.all(
      [this.session, ...this.topics].map((session) =>
        session
          .close()
          .catch((error: unknown) =>
            this.report('stream unsubscribe failed', error),
          ),
      ),
    );
    await this.presence
      .disconnected(this.session.channel, this.id)
      .catch((error: unknown) => this.report('presence leave failed', error));
    this.onClosed?.();
  }

  private scheduleBeat(heartbeatMs: number): void {
    this.cancelHeartbeat = TimerScheduler.armDetached(heartbeatMs, () => {
      void this.beat(heartbeatMs).finally(() => {
        if (!this.closing) {
          this.scheduleBeat(heartbeatMs);
        }
      });
    });
  }

  private async beat(heartbeatMs: number): Promise<void> {
    if (await this.mustClose()) {
      await this.close();
      return;
    }
    this.sink.keepAlive();
    this.session.catchUp();
    this.topics.forEach((topic) => topic.catchUp());
    await this.announce(heartbeatMs);
  }

  private async mustClose(): Promise<boolean> {
    try {
      const revoked = await this.revocations.revokedSince(
        this.session.principal,
        this.openedAt,
      );
      this.failedChecks = 0;
      return revoked;
    } catch (error) {
      this.failedChecks += 1;
      this.report('revocation check failed', error);
      return this.failedChecks >= RealtimeConnection.MAX_FAILED_CHECKS;
    }
  }

  /** The mark lasts two heartbeats: if one is lost, the user does not appear disconnected. */
  private async announce(heartbeatMs: number): Promise<void> {
    await this.presence
      .connected(this.session.channel, this.id, 2 * heartbeatMs)
      .catch((error: unknown) => this.report('presence update failed', error));
  }

  private report(message: string, error: unknown): void {
    this.logger.warn(message, {
      connectionId: this.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
