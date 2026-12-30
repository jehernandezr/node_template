import { Module, type DynamicModule } from '@nestjs/common';
import { ResilienceRegistry } from '@platform/resilience';
import { TransactionManager, IdGenerator } from '@platform/kernel';
import { CachePort } from '../cache-port.ts';
import { CallerWait } from '../caller-wait.ts';
import { CacheAside } from '../cache-aside.ts';
import { CacheMetrics } from '../cache-metrics.ts';
import { MetricsCacheErrorReporter } from '../metrics-cache-error-reporter.ts';
import { NoTransactionScope } from '../no-transaction-scope.ts';
import { NoopCacheErrorReporter } from '../noop-cache-error-reporter.ts';
import { SingleFlight } from '../single-flight.ts';
import { TtlJitter } from '../ttl-jitter.ts';
import { VersionedKeyspace } from '../versioned-keyspace.ts';
import { CacheFeatureModule } from './cache-feature.module.ts';
import { cacheAsideToken } from './cache-tokens.ts';
import type {
  CacheFeatureOptions,
  CacheModuleExtras,
  CacheModuleOptions,
} from './cache-module-options.ts';
import { ConfigurableModuleBuilder } from '@nestjs/common';
import { CACHE_OPTIONS } from './cache-tokens.ts';
import { CacheProviders } from './cache.providers.ts';

export const { ConfigurableModuleClass: CacheConfigurableModule } =
  new ConfigurableModuleBuilder<CacheModuleOptions>({
    optionsInjectionToken: CACHE_OPTIONS,
  })
    .setClassMethodName('forRoot')
    .setExtras<CacheModuleExtras>({ isGlobal: true }, (definition, extras) => ({
      ...definition,
      global: extras.isGlobal,
      providers: [
        ...(definition.providers ?? []),
        ...CacheProviders.build(extras),
      ],
      exports: CacheProviders.exports(extras),
    }))
    .build();

/**
 * Application cache. `forRoot` registers the port and its collaborators
 * (global by default); `forFeature` provides one `CacheAside` per namespace.
 */
@Module({})
export class CacheModule extends CacheConfigurableModule {
  /** Registers the cache port and the collaborators shared by every namespace. */
  static override forRoot(
    options: CacheModuleOptions & Partial<CacheModuleExtras> = {},
  ): DynamicModule {
    return super.forRoot(options);
  }

  /**
   * Returns the namespace's `CacheAside`, with its versioned keys under that name.
   * @param feature Namespace and options.
   * @returns The module.
   */
  static forFeature(feature: CacheFeatureOptions): DynamicModule {
    const { namespace } = feature;
    return {
      module: CacheFeatureModule,
      imports: feature.imports ?? [],
      providers: [
        {
          provide: cacheAsideToken(namespace),
          useFactory: (
            cache: CachePort,
            resilience: ResilienceRegistry,
            wait: CallerWait,
            singleFlight: SingleFlight,
            jitter: TtlJitter,
            ids: IdGenerator,
            noTransactions: NoTransactionScope,
            noopReporter: NoopCacheErrorReporter,
            transactions?: TransactionManager,
            metrics?: CacheMetrics,
          ) =>
            new CacheAside(
              cache,
              new VersionedKeyspace(cache, { prefix: namespace, ids }),
              { resilience },
              {
                singleFlight,
                jitter,
                wait,
                transactions: transactions ?? noTransactions,
                reporter: metrics
                  ? new MetricsCacheErrorReporter(metrics, namespace)
                  : noopReporter,
              },
            ),
          inject: [
            CachePort,
            ResilienceRegistry,
            CallerWait,
            SingleFlight,
            TtlJitter,
            IdGenerator,
            NoTransactionScope,
            NoopCacheErrorReporter,
            { token: TransactionManager, optional: true },
            { token: CacheMetrics, optional: true },
          ],
        },
      ],
      exports: [cacheAsideToken(namespace)],
    };
  }
}
