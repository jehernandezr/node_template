import type { IncomingMessage, ServerResponse } from 'node:http';
import { StreamAuthenticator } from '../auth/stream-authenticator.ts';
import { StreamRejection } from '../auth/stream-rejection.ts';
import type { RealtimeHost } from '../realtime-host.ts';
import { RealtimeTransport } from '../realtime-transport.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { SseResponseSink } from './sse-response-sink.ts';

/**
 * `GET <path>` as `text/event-stream`. Resumes from `Last-Event-ID`, which the browser sends only when
 * reconnecting, so a dropped connection loses no frames as long as they are still retained in the stream.
 */
export class SseTransport extends RealtimeTransport {
  constructor(
    private readonly connections: RealtimeConnections,
    private readonly authenticator: StreamAuthenticator,
    private readonly path: string,
  ) {
    super();
  }

  override attach(host: RealtimeHost): void {
    host.get(this.path, (request, response) => {
      this.serve(request, response).catch((error: unknown) =>
        response.destroy(error instanceof Error ? error : undefined),
      );
    });
  }

  override close(): Promise<void> {
    return this.connections.closeAll();
  }

  /**
   * A client that disconnected during the catch-up will no longer emit `close`.
   */
  private async serve(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    if (!this.connections.accepting()) {
      SseTransport.refuse(response, StreamRejection.overloaded());
      return;
    }
    const principal = await this.authenticator
      .authenticate({
        authorization: request.headers.authorization,
      })
      .catch((error: unknown) => SseTransport.rejected(response, error));
    if (principal === null) {
      return;
    }
    const topics = await this.connections.topicsFor(
      principal,
      new URL(request.url ?? '/', 'http://stream').searchParams.get('topics'),
    );
    if (topics instanceof StreamRejection) {
      SseTransport.refuse(response, topics);
      return;
    }
    const lastEventId = request.headers['last-event-id'];
    const connection = await this.connections.connect(
      principal,
      new SseResponseSink(response),
      typeof lastEventId === 'string' ? lastEventId : undefined,
      topics,
    );
    if (response.closed) {
      await connection.close();
      return;
    }
    response.on('close', () => void connection.close());
  }

  /**
   * An instance with no room for another connection answers 503 with `Retry-After` before authenticating. An invalid
   * credential answers 401; a revocation state that cannot be checked answers 503 with `Retry-After`, so
   * the client keeps its session. A failure that is not an authentication one is a server error and goes on its way.
   */
  private static rejected(response: ServerResponse, error: unknown): null {
    const rejection = StreamRejection.of(error);
    if (rejection === null) {
      throw error;
    }
    SseTransport.refuse(response, rejection);
    return null;
  }

  private static refuse(
    response: ServerResponse,
    rejection: StreamRejection,
  ): void {
    response.writeHead(rejection.status, {
      'Content-Type': 'application/problem+json',
      'Cache-Control': 'no-store',
      ...(rejection.retryable
        ? { 'Retry-After': String(StreamRejection.RETRY_AFTER_SECONDS) }
        : {}),
    });
    response.end(JSON.stringify(rejection.problem()));
  }
}
