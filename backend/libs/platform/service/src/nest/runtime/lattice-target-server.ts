import {
  createServer,
  type IncomingMessage,
  type RequestListener,
  type Server,
  type ServerResponse,
} from 'node:http';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { LatticeEntries } from '@platform/internal-api';
import type { ServiceAddress } from '../bootstrap/running-service.ts';

/**
 * The listener of the Lattice target port: a second HTTP server over the same application, which only VPC Lattice
 * reaches (ADR 0040). It admits each request into `LatticeEntries` before the application sees it, so the caller
 * identity Lattice sends counts on this port alone; the public port drops the header. It belongs to the root module
 * and drains on shutdown with the public server, before the modules the requests use close.
 */
@Injectable()
export class LatticeTargetServer implements OnModuleDestroy {
  private server: Server | undefined;

  constructor(
    private readonly host: HttpAdapterHost,
    private readonly entries: LatticeEntries,
  ) {}

  /**
   * Listens on the Lattice target port and hands each request, once admitted, to the application.
   * @param port Port; with 0 the operating system picks a free one.
   * @param hostname Interface to listen on.
   * @returns The address it listens on.
   */
  async listen(port: number, hostname: string): Promise<ServiceAddress> {
    const application = this.host.httpAdapter.getInstance<RequestListener>();
    const server = createServer(
      (request: IncomingMessage, response: ServerResponse) => {
        this.entries.admit(request);
        application(request, response);
      },
    );
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, hostname, () => {
        server.off('error', reject);
        resolve();
      });
    });
    this.server = server;
    const address = server.address();
    return typeof address === 'object' && address !== null
      ? { host: address.address, port: address.port }
      : { host: hostname, port };
  }

  /**
   * Stops accepting connections and waits until every request in flight has its response. Without a listener there
   * is nothing to drain.
   * @returns Resolves once the server is closed.
   */
  async onModuleDestroy(): Promise<void> {
    const server = this.server;
    if (server === undefined) return;
    this.server = undefined;
    server.closeIdleConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) =>
        error === undefined ? resolve() : reject(error),
      );
    });
  }
}
