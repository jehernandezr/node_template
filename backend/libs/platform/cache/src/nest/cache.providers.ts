import type { Abstract, Provider, Type } from '@nestjs/common';
import { Clock, RandomSource } from '@platform/kernel';
import type { MetricsPort } from '@platform/observability';
import { CachePort } from '../cache-port.ts';
import { CallerWait } from '../caller-wait.ts';
import { CacheMetrics } from '../cache-metrics.ts';
import { InMemoryCache } from '../in-memory-cache.ts';
import { NoTransactionScope } from '../no-transaction-scope.ts';
import { NoopCacheErrorReporter } from '../noop-cache-error-reporter.ts';
import { SingleFlight } from '../single-flight.ts';
import { TtlJitter } from '../ttl-jitter.ts';
import { CACHE_METRICS, CACHE_OPTIONS } from './cache-tokens.ts';
import type {
  CacheModuleExtras,
  CacheModuleOptions,
} from './cache-module-options.ts';

/** Providers of the cache root module and those it exports. */
export class CacheProviders {
  /**
   * Builds the providers of the cache with its adapters.
   * @param extras Cache port and metrics adapters.
   * @returns The providers.
   */
  static build(extras: CacheModuleExtras): Provider[] {
    return [
      {
        provide: InMemoryCache,
        useFactory: (clock: Clock) => new InMemoryCache({ clock }),
        inject: [Clock],
      },
      { provide: CachePort, useExisting: extras.store ?? InMemoryCache },
      {
        provide: CallerWait,
        useFactory: (clock: Clock) => new CallerWait(clock),
        inject: [Clock],
      },
      {
        provide: SingleFlight,
        useFactory: (wait: CallerWait, options: CacheModuleOptions) =>
          new SingleFlight(wait, {
            maxKeyLength: options.singleFlightMaxKeyLength,
          }),
        inject: [CallerWait, CACHE_OPTIONS],
      },
      {
        provide: TtlJitter,
        useFactory: (random: RandomSource) => new TtlJitter(random),
        inject: [RandomSource],
      },
      NoTransactionScope,
      NoopCacheErrorReporter,
      ...CacheProviders.metricsProviders(extras),
    ];
  }

  /**
   * Lists the tokens the cache module exports.
   * @param extras Cache port and metrics adapters.
   * @returns The exported tokens.
   */
  static exports(
    extras: CacheModuleExtras,
  ): Array<Abstract<unknown> | Type<unknown>> {
    const base: Array<Abstract<unknown> | Type<unknown>> = [
      CachePort,
      CallerWait,
      SingleFlight,
      TtlJitter,
      NoTransactionScope,
      NoopCacheErrorReporter,
    ];
    return extras.metrics === undefined ? base : [...base, CacheMetrics];
  }

  private static metricsProviders(extras: CacheModuleExtras): Provider[] {
    if (extras.metrics === undefined) {
      return [];
    }
    const metrics: Type<MetricsPort> | Abstract<MetricsPort> = extras.metrics;
    return [
      { provide: CACHE_METRICS, useExisting: metrics },
      {
        provide: CacheMetrics,
        useFactory: (port: MetricsPort) => new CacheMetrics(port),
        inject: [CACHE_METRICS],
      },
    ];
  }
}
