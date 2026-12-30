import { PassThrough } from 'node:stream';
import { validateContract, type ProblemDetails } from '@contracts/platform';
import type { z } from 'zod';

/** Names of the server-sent events of a route that streams its progress. */
export enum RouteEventName {
  Message = 'message',
  Result = 'result',
  Problem = 'problem',
}

/** What a handler sends while its route streams: one progress event at a time. */
export interface RouteEvents<Event> {
  /**
   * Sends one progress event to the client.
   * @param event A value of the route's `events` schema.
   */
  send(event: Event): void;
}

/**
 * The server-sent events of one call of a route with `events`: every `message` event carries one progress value, and
 * the stream ends with one `result` event that carries the response or one `problem` event with the Problem Details.
 * A progress value that breaks the schema is a programming fault: it throws, and the call ends with its problem.
 */
export class RouteEventStream<Event = unknown> implements RouteEvents<Event> {
  static readonly CONTENT_TYPE = 'text/event-stream';

  /** The bytes of the stream, for the response. */
  readonly body = new PassThrough();

  /**
   * @param routeId Route whose progress this is, for the error of a value that breaks its schema.
   * @param schema The route's `events` schema.
   */
  constructor(
    private readonly routeId: string,
    private readonly schema: z.ZodType,
  ) {}

  /**
   * Whether the client asked for the stream with `Accept: text/event-stream`.
   * @param accept The request's `Accept` header.
   * @returns True when it lists the event stream type.
   */
  static accepts(accept: string | string[] | undefined): boolean {
    const values = Array.isArray(accept) ? accept : [accept ?? ''];
    return values.some((value) =>
      value
        .split(',')
        .some(
          (type) =>
            type.split(';')[0]?.trim().toLowerCase() ===
            RouteEventStream.CONTENT_TYPE,
        ),
    );
  }

  /**
   * Sends one progress event.
   * @param event A value of the route's `events` schema.
   * @throws Error when the value breaks the schema.
   */
  send(event: Event): void {
    const result = validateContract(this.schema, event);
    if (!result.ok) {
      throw new Error(`Event of ${this.routeId} does not match its contract`);
    }
    this.write(RouteEventName.Message, event);
  }

  /**
   * Ends the stream with the response.
   * @param response The value the handler returned.
   */
  finish(response: unknown): void {
    this.end(RouteEventName.Result, response);
  }

  /**
   * Ends the stream with the error of the call.
   * @param problem Its Problem Details.
   */
  fail(problem: ProblemDetails): void {
    this.end(RouteEventName.Problem, problem);
  }

  private end(name: RouteEventName, data: unknown): void {
    if (this.open) {
      this.body.end(RouteEventStream.frame(name, data));
    }
  }

  private write(name: RouteEventName, data: unknown): void {
    if (this.open) {
      this.body.write(RouteEventStream.frame(name, data));
    }
  }

  private get open(): boolean {
    return !this.body.writableEnded && !this.body.destroyed;
  }

  private static frame(name: RouteEventName, data: unknown): string {
    return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  }
}
