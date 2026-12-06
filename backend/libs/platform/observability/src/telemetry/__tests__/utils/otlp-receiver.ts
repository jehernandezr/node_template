import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { OtlpPath } from '../../otlp-path.enum.ts';

/** One OTLP/HTTP JSON request the receiver accepted. */
export interface OtlpRequest {
  readonly path: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: unknown;
}

interface OtlpTraceBody {
  readonly resourceSpans?: readonly {
    readonly scopeSpans?: readonly {
      readonly spans?: readonly { readonly name: string }[];
    }[];
  }[];
}

/** Local OTLP/HTTP receiver on loopback that keeps every JSON export it gets, for exporter tests. */
export class OtlpReceiver {
  readonly requests: OtlpRequest[] = [];
  private readonly server: Server;

  constructor() {
    this.server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        this.requests.push({
          path: request.url ?? '',
          headers: request.headers,
          body: JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown,
        });
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end('{}');
      });
    });
  }

  /** Base OTLP endpoint of the receiver, without a signal path. */
  get endpoint(): string {
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  /** Starts listening on a free loopback port. */
  start(): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(0, '127.0.0.1', resolve);
    });
  }

  /** Stops listening. */
  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  /** Forgets the requests received so far. */
  reset(): void {
    this.requests.length = 0;
  }

  /** Names of the spans received on the traces path, in arrival order. */
  spanNames(): string[] {
    return this.requests
      .filter((request) => request.path === `/${OtlpPath.Traces}`)
      .flatMap((request) =>
        ((request.body as OtlpTraceBody).resourceSpans ?? []).flatMap(
          (resource) =>
            (resource.scopeSpans ?? []).flatMap((scope) =>
              (scope.spans ?? []).map((span) => span.name),
            ),
        ),
      );
  }
}
