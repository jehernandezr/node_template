import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { RouteEvents } from '../route-event-stream.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/** Reads the event stream that `EventStreamInterceptor` opened for the request. */
export class EventsFactory {
  /**
   * Reads the stream of progress events of the call.
   * @param _data Unused decorator data.
   * @param context Execution context.
   * @returns The stream, or `null` when the client asked for JSON.
   */
  static create(
    _data: unknown,
    context: ExecutionContext,
  ): RouteEvents<unknown> | null {
    const request = context.switchToHttp().getRequest<PipelineRequest>();
    return request[HttpRequestKey.Events] ?? null;
  }
}

/**
 * `@Events()`: where the handler of a route with `events` sends its progress, or `null` when the client asked for the
 * JSON response alone; the handler returns its response either way.
 */
export const Events = createParamDecorator(EventsFactory.create);
