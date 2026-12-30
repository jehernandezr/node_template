import {
  Injectable,
  StreamableFile,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { LoggerPort, RequestContextStore } from '@platform/observability';
import { of, type Observable } from 'rxjs';
import { HttpHeader } from '../http-header.enum.ts';
import type { HttpResponseView } from '../http-response-view.ts';
import { ProblemDetailsMapper } from '../problem-details-mapper.ts';
import { RouteEventStream } from '../route-event-stream.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/**
 * Serves a route with `events` as server-sent events when the client asks for `text/event-stream`: the response opens
 * at once, the handler sends its progress through `@Events()`, and what it returns, checked against the contract,
 * or the Problem Details of what it throws, ends the stream. A client that goes away stops the handler. Any other
 * request goes on as JSON.
 */
@Injectable()
export class EventStreamInterceptor implements NestInterceptor {
  private static readonly FIRST_SERVER_ERROR = 500;

  constructor(
    private readonly mapper: ProblemDetailsMapper,
    private readonly store: RequestContextStore,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Opens the event stream of a streaming call, or lets the call go on as JSON.
   * @param context Execution context of the request.
   * @param next The rest of the pipeline and the handler.
   * @returns The stream as the response body, or the handler's response.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<PipelineRequest>();
    const route = request[HttpRequestKey.Call]?.route;
    if (
      route?.events == null ||
      !RouteEventStream.accepts(request.headers[HttpHeader.Accept])
    ) {
      return next.handle();
    }
    const stream = new RouteEventStream(route.id, route.events);
    request[HttpRequestKey.Events] = stream;
    const traceId = this.store.current()?.traceId;
    const subscription = next.handle().subscribe({
      next: (response: unknown) => stream.finish(response),
      error: (error: unknown) => {
        const problem = this.mapper.map(error, {
          instance: request.path,
          ...(traceId !== undefined && { traceId }),
        });
        if (problem.status >= EventStreamInterceptor.FIRST_SERVER_ERROR) {
          this.logger.error('streamed request failed', {
            status: problem.status,
            path: request.path,
            ...(error instanceof Error && { stack: error.stack }),
          });
        }
        stream.fail(problem.body);
      },
    });
    stream.body.once('close', () => subscription.unsubscribe());
    const response = http.getResponse<HttpResponseView>();
    response.setHeader(HttpHeader.CacheControl, 'no-store');
    response.setHeader(HttpHeader.AccelBuffering, 'no');
    return of(
      new StreamableFile(stream.body, { type: RouteEventStream.CONTENT_TYPE }),
    );
  }
}
