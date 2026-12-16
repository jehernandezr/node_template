import type { Abstract, OnModuleInit, Type } from '@nestjs/common';
import type { ModuleRef } from '@nestjs/core';
import { FileStorage, InMemoryFileStorage } from '@platform/files';
import {
  BloomFilterFactory,
  InMemoryBloomFilterFactory,
} from '@platform/bloom';
import { CachePort, InMemoryCache } from '@platform/cache';
import {
  BuiltArtifactEnvironment,
  ConfigValidationError,
  DeployEnvironment,
} from '@platform/config';
import { FlagStore, InMemoryFlagStore } from '@platform/flags';
import { IdempotencyStore, JobLock } from '@platform/kernel';
import {
  InMemoryUsageCounterStore,
  UsageCounterStore,
} from '@platform/metering';
import { InMemoryIdempotencyStore } from '@platform/primitives';
import { InMemoryRateLimiter, RateLimiter } from '@platform/rate-limit';
import {
  InMemoryPresenceTracker,
  InMemoryRealtimeStream,
  PresenceTracker,
  RealtimeStream,
} from '@platform/realtime';
import { InProcessJobLock } from '@platform/scheduling';
import {
  InProcessDirectoryChannel,
  NullRoutingCache,
  RoutingCache,
  ShardDirectoryChannel,
} from '@platform/sharding';

/** A platform port and its adapters that keep their state inside one process. */
interface LocalOnlyBinding {
  readonly port: Abstract<unknown>;
  readonly adapters: readonly Type<unknown>[];
}

/** The variable that names the environment a process runs in. */
enum LocalOnlyVariable {
  DeployEnvironment = 'DEPLOY_ENVIRONMENT',
}

/**
 * Refuses to start a process outside `local` when a platform port resolves to an adapter whose state lives in one
 * process: an in-memory store, an in-process lock or channel, or a routing cache that stores nothing. Each instance of
 * a deployed service would then see its own cache, limits, locks and presence, and three of them grow without bound
 *.
 */
export class LocalOnlyAdapters implements OnModuleInit {
  /** Each port the platform binds and the adapters of it that only `local` may use. */
  static readonly BINDINGS: readonly LocalOnlyBinding[] = [
    { port: CachePort, adapters: [InMemoryCache] },
    { port: RateLimiter, adapters: [InMemoryRateLimiter] },
    { port: BloomFilterFactory, adapters: [InMemoryBloomFilterFactory] },
    { port: JobLock, adapters: [InProcessJobLock] },
    { port: RoutingCache, adapters: [NullRoutingCache] },
    { port: ShardDirectoryChannel, adapters: [InProcessDirectoryChannel] },
    { port: UsageCounterStore, adapters: [InMemoryUsageCounterStore] },
    { port: IdempotencyStore, adapters: [InMemoryIdempotencyStore] },
    { port: RealtimeStream, adapters: [InMemoryRealtimeStream] },
    { port: PresenceTracker, adapters: [InMemoryPresenceTracker] },
    { port: FlagStore, adapters: [InMemoryFlagStore] },
    { port: FileStorage, adapters: [InMemoryFileStorage] },
  ];

  /**
   * @param moduleRef Resolves the ports across every module of the process.
   * @param environment The `DEPLOY_ENVIRONMENT` of the process.
   */
  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly environment: string,
  ) {}

  /**
   * Reads the deploy environment of a process from its variables.
   * @param env Environment variables.
   * @returns `DEPLOY_ENVIRONMENT`, or `local` in a development process that names none.
   * @throws ConfigValidationError in a built artifact (`NODE_ENV=production`) that names none.
   */
  static environmentOf(env: Record<string, string | undefined>): string {
    return BuiltArtifactEnvironment.of(env);
  }

  /**
   * Checks the bound ports once every provider exists, before the process serves anything.
   * @throws ConfigValidationError outside `local` when a port resolves to a local-only adapter.
   */
  onModuleInit(): void {
    if (this.environment === DeployEnvironment.Local) return;
    const found = this.found();
    if (found.length === 0) return;
    throw new ConfigValidationError([
      {
        path: LocalOnlyVariable.DeployEnvironment,
        code: 'custom',
        message: `${this.environment} cannot run on adapters that keep their state in one process: ${found.join(', ')}`,
      },
    ]);
  }

  /**
   * The bound ports whose adapter keeps its state in one process, whatever the environment.
   * @returns `Port: Adapter` for each one, in the order of `BINDINGS`.
   */
  found(): string[] {
    return LocalOnlyAdapters.BINDINGS.flatMap(({ port, adapters }) => {
      const bound = this.resolve(port);
      const adapter = adapters.find((candidate) => bound instanceof candidate);
      return adapter === undefined ? [] : [`${port.name}: ${adapter.name}`];
    });
  }

  private resolve(port: Abstract<unknown>): unknown {
    try {
      return this.moduleRef.get(port, { strict: false });
    } catch {
      return null;
    }
  }
}
