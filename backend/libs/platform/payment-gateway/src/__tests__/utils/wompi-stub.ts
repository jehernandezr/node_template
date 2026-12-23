/** A request the stub received. */
export interface StubRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/** An answer the stub gives: status and JSON body. */
export interface StubAnswer {
  readonly status: number;
  readonly body: unknown;
}

/**
 * `fetch` double for the Wompi API: answers each `METHOD path` with the answer queued for it (the last one repeats)
 * and records every request.
 */
export class WompiStub {
  readonly requests: StubRequest[] = [];
  private readonly answers = new Map<string, StubAnswer[]>();

  /**
   * Queues an answer.
   * @param route `METHOD path`, for example `POST /transactions`.
   * @param answer What to answer.
   * @returns The stub.
   */
  on(route: string, answer: StubAnswer): this {
    this.answers.set(route, [...(this.answers.get(route) ?? []), answer]);
    return this;
  }

  /** The `fetch` to give the adapter. */
  readonly fetch = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    const path = `${url.pathname.replace(/^\/v1/, '')}${url.search}`;
    const method = init?.method ?? 'GET';
    this.requests.push({
      method,
      path,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const queue = this.answers.get(`${method} ${path}`) ?? [];
    const answer = queue.length > 1 ? queue.shift() : queue[0];
    if (answer === undefined) {
      return new Response(
        JSON.stringify({ error: { type: 'NOT_FOUND_ERROR' } }),
        { status: 404 },
      );
    }
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  };
}
