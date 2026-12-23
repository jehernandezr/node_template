/** A request the stub received. */
export interface StubRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/** One server-sent event of a streamed answer. */
export interface StubEvent {
  readonly event: string;
  readonly data: unknown;
}

/** An answer the stub gives: status and JSON body, server-sent events when `events` is set, JSON lines with `lines`. */
export interface StubAnswer {
  readonly status: number;
  readonly body: unknown;
  readonly events?: readonly StubEvent[];
  readonly lines?: readonly unknown[];
}

/**
 * `fetch` double for a JSON API, streamed or not: answers each `METHOD path` (without the query) with the answer queued for it, the last
 * one repeating, and records every request.
 */
export class JsonApiStub {
  readonly requests: StubRequest[] = [];
  private readonly answers = new Map<string, StubAnswer[]>();

  /**
   * Queues an answer.
   * @param route `METHOD path`, for example `POST /v1/messages`.
   * @param answer What to answer.
   * @returns The stub.
   */
  on(route: string, answer: StubAnswer): this {
    this.answers.set(route, [...(this.answers.get(route) ?? []), answer]);
    return this;
  }

  /**
   * The body of the last request.
   * @returns The parsed JSON body, or `undefined` before any request.
   */
  lastBody(): unknown {
    return this.requests.at(-1)?.body;
  }

  /** The `fetch` to give the adapter or the SDK client. */
  readonly fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? 'GET';
    this.requests.push({
      method,
      path: url.pathname,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const queue = this.answers.get(`${method} ${url.pathname}`) ?? [];
    const answer = queue.length > 1 ? queue.shift() : queue[0];
    if (answer === undefined) {
      return new Response(JSON.stringify({ error: 'no answer queued' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (answer.lines !== undefined) {
      return new Response(
        answer.lines.map((line) => JSON.stringify(line)).join('\n'),
        {
          status: answer.status,
          headers: { 'content-type': 'application/binary' },
        },
      );
    }
    if (answer.events !== undefined) {
      return new Response(
        answer.events
          .map(
            ({ event, data }) =>
              `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
          )
          .join(''),
        {
          status: answer.status,
          headers: { 'content-type': 'text/event-stream' },
        },
      );
    }
    return new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    });
  };
}
