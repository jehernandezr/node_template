import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { DirectoryChangeSubscription } from '../directory-change-subscription.ts';
import { ShardingError } from '../errors/sharding-error.ts';
import { ShardingErrorCode } from '../errors/sharding-error-code.enum.ts';
import { InProcessDirectoryChannel } from '../in-process-directory-channel.ts';
import { NullRoutingCache } from '../null-routing-cache.ts';
import { DirectoryStore } from '../ports/directory-store.ts';
import { DirectoryWriter } from '../ports/directory-writer.ts';
import { TenantWriteGate } from '../ports/tenant-write-gate.ts';
import { DirectoryWriteGate } from '../write-gate/directory-write-gate.ts';
import { PlacementTransition } from '../write-gate/placement-transition.ts';
import { TenantWriteWaiter } from '../write-gate/tenant-write-waiter.ts';
import type { TenantWriteWaiterOptions } from '../write-gate/tenant-write-waiter-options.ts';
import { RoutingCache } from '../ports/routing-cache.ts';
import { ShardDirectoryChannel } from '../ports/shard-directory-channel.ts';
import { ShardRouter } from '../shard-router.ts';
import { ConsistentHashStrategy } from '../sharding-strategy.ts';
import type {
  ShardingModuleExtras,
  ShardingModuleOptions,
} from './sharding-module-options.ts';
import {
  ConfigurableModuleBuilder,
  type ConfigurableModuleAsyncOptions,
} from '@nestjs/common';

/** Options of `ShardingModule.forRootAsync`, without the adapters. */
export type ShardingModuleAsyncOptions =
  ConfigurableModuleAsyncOptions<ShardingModuleOptions>;

export const {
  ConfigurableModuleClass: ShardingModuleClass,
  MODULE_OPTIONS_TOKEN: SHARDING_OPTIONS,
} = new ConfigurableModuleBuilder<ShardingModuleOptions>()
  .setClassMethodName('forRoot')
  .build();

/**
 * Connects the change channel, the router and the directory. Provides `ShardRouter` and
 * `DirectoryChangeSubscription`; subscribes the channel on startup and closes it on destroy.
 * It is global because persistence and other modules use it without importing it.
 */
@Module({})
export class ShardingModule
  extends ShardingModuleClass
  implements OnModuleInit, OnModuleDestroy
{
  private static readonly DEFAULT_WRITE_WAIT: TenantWriteWaiterOptions = {
    maxWaitMs: 5_000,
    pollMs: 100,
  };

  constructor(private readonly subscription: DirectoryChangeSubscription) {
    super();
  }

  static override forRoot(
    options: ShardingModuleOptions & ShardingModuleExtras,
  ): DynamicModule {
    return ShardingModule.complete(super.forRoot(options), options);
  }

  static override forRootAsync(
    options: ShardingModuleAsyncOptions & ShardingModuleExtras,
  ): DynamicModule {
    return ShardingModule.complete(super.forRootAsync(options), options);
  }

  onModuleInit(): Promise<void> {
    return this.subscription.start();
  }

  onModuleDestroy(): Promise<void> {
    return this.subscription.stop();
  }

  /** @throws ShardingError `InvalidConfiguration` when `directory` is missing. */
  private static complete(
    base: DynamicModule,
    extras: ShardingModuleExtras,
  ): DynamicModule {
    if (extras.directory === undefined) {
      throw new ShardingError(
        ShardingErrorCode.InvalidConfiguration,
        'ShardingModule needs the directory type in `directory`',
        { details: { option: 'directory' } },
      );
    }
    return {
      ...base,
      global: true,
      providers: [
        ...(base.providers ?? []),
        ...ShardingModule.providersFor(extras.directory, extras),
      ],
      exports: [
        ShardRouter,
        DirectoryChangeSubscription,
        DirectoryStore,
        DirectoryWriter,
        PlacementTransition,
        TenantWriteGate,
        TenantWriteWaiter,
      ],
    };
  }

  private static writeGateProviders(extras: ShardingModuleExtras): Provider[] {
    return [
      extras.writeGate === undefined
        ? {
            provide: TenantWriteGate,
            useFactory: (
              router: ShardRouter,
              transition: PlacementTransition,
            ) => new DirectoryWriteGate(router, transition),
            inject: [ShardRouter, PlacementTransition],
          }
        : { provide: TenantWriteGate, useExisting: extras.writeGate },
      {
        provide: TenantWriteWaiter,
        useFactory: (
          options: ShardingModuleOptions,
          gate: TenantWriteGate,
          clock: Clock,
        ) =>
          new TenantWriteWaiter(
            gate,
            clock,
            options.writeWait ?? ShardingModule.DEFAULT_WRITE_WAIT,
          ),
        inject: [SHARDING_OPTIONS, TenantWriteGate, Clock],
      },
    ];
  }

  private static providersFor(
    directory: NonNullable<ShardingModuleExtras['directory']>,
    extras: ShardingModuleExtras,
  ): Provider[] {
    return [
      NullRoutingCache,
      InProcessDirectoryChannel,
      { provide: DirectoryStore, useExisting: directory },
      { provide: DirectoryWriter, useExisting: directory },
      {
        provide: PlacementTransition,
        useFactory: (writer: DirectoryWriter, router: ShardRouter) =>
          new PlacementTransition(writer, router),
        inject: [DirectoryWriter, ShardRouter],
      },
      ...ShardingModule.writeGateProviders(extras),
      {
        provide: RoutingCache,
        useExisting: extras.routingCache ?? NullRoutingCache,
      },
      {
        provide: ShardDirectoryChannel,
        useExisting: extras.channel ?? InProcessDirectoryChannel,
      },
      {
        provide: ConsistentHashStrategy,
        useFactory: () => new ConsistentHashStrategy(),
      },
      {
        provide: ShardRouter,
        useFactory: (
          options: ShardingModuleOptions,
          directory: DirectoryStore,
          cache: RoutingCache,
          channel: ShardDirectoryChannel,
          clock: Clock,
          consistentHash: ConsistentHashStrategy,
        ) =>
          new ShardRouter({
            ...options.router,
            strategy: options.router?.strategy ?? consistentHash,
            directory,
            sharedCache: cache,
            changes: channel,
            clock: clock,
          }),
        inject: [
          SHARDING_OPTIONS,
          DirectoryStore,
          RoutingCache,
          ShardDirectoryChannel,
          Clock,
          ConsistentHashStrategy,
        ],
      },
      {
        provide: DirectoryChangeSubscription,
        useFactory: (router: ShardRouter, channel: ShardDirectoryChannel) =>
          new DirectoryChangeSubscription(router, channel),
        inject: [ShardRouter, ShardDirectoryChannel],
      },
    ];
  }
}
