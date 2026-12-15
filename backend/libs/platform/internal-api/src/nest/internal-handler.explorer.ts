import type { OnApplicationBootstrap } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { ProviderMethodScanner } from '@platform/kernel/nest';
import { InternalRouter } from '../server/internal-router.ts';
import { BoundMethodHandler } from './bound-method-handler.ts';
import { InternalHandlerMetadata } from './internal-handler.metadata.ts';
import { PublishedContracts } from './published-contracts.ts';

/**
 * Registers in the router the methods decorated with `@InternalHandler` from all
 * providers and checks that each published call has its own, so a
 * service with an RPC without a handler does not start.
 */
@Injectable()
export class InternalHandlerExplorer implements OnApplicationBootstrap {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly router: InternalRouter,
    private readonly published: PublishedContracts,
  ) {}

  /**
   * Walks the methods of every provider with `ProviderMethodScanner` and, for each one with
   * `InternalHandlerMetadata.read(...)`, calls `router.register(call, new BoundMethodHandler(instance, name))`. At the
   * end `router.assertComplete(published)`.
   * @throws InternalApiError `MissingHandler` or `DuplicateCall`; it makes startup fail.
   */
  onApplicationBootstrap(): void {
    new ProviderMethodScanner(this.discovery, this.scanner).scan(
      (instance, name, method) => {
        const call = InternalHandlerMetadata.read(method);
        if (call !== null) {
          this.router.register(call, new BoundMethodHandler(instance, name));
        }
      },
    );
    this.router.assertComplete(this.published);
  }
}
