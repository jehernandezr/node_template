import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { ProviderMethodScanner } from '@platform/kernel/nest';
import type { MessageEnvelope } from '../envelope/message-envelope.ts';
import { MessageDispatcher } from '../dispatch/message-dispatcher.ts';
import { SubscribeMetadata } from './subscribe-metadata.ts';

/**
 * Discovers the methods decorated with `@Subscribe` across all providers and
 * registers them in the `MessageDispatcher`, so a consumer does not call `register`
 * by hand. Runs in `onApplicationBootstrap`, when all modules have already started.
 */
@Injectable()
export class MessagingExplorer implements OnApplicationBootstrap {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly dispatcher: MessageDispatcher,
  ) {}

  /**
   * Registers each method decorated with `@Subscribe`, with `this` bound to its instance. `ProviderMethodScanner`
   * walks a provider registered under several tokens (`useExisting`) once.
   */
  onApplicationBootstrap(): void {
    new ProviderMethodScanner(this.discovery, this.scanner).scan(
      (instance, _name, method) => {
        const contract = SubscribeMetadata.contractOf(method);
        if (contract === null) {
          return;
        }
        const handler = method as (
          data: unknown,
          envelope: MessageEnvelope,
        ) => unknown;
        this.dispatcher.register(contract, async (data, envelope) => {
          await handler.call(instance, data, envelope);
        });
      },
    );
  }
}
