import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

/**
 * Drains the HTTP server first when the application shuts down. It belongs to the root module, whose destroy hooks
 * run before those of the modules it imports, so the requests in flight finish while the databases, Valkey and the
 * AWS clients they use are still open.
 */
@Injectable()
export class HttpServerDrain implements OnModuleDestroy {
  constructor(private readonly host: HttpAdapterHost) {}

  /**
   * Stops accepting connections and waits until every request in flight has its response. A process without an HTTP
   * server has nothing to drain.
   * @returns Resolves once the server is closed.
   */
  async onModuleDestroy(): Promise<void> {
    await this.host.httpAdapter?.close();
  }
}
