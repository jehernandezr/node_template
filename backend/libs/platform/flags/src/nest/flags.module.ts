import {
  Module,
  type Abstract,
  type DynamicModule,
  type Provider,
  type Type,
} from '@nestjs/common';
import type { CacheAside } from '@platform/cache';
import { CacheModule, cacheAsideToken } from '@platform/cache/nest';
import { ConfigModule } from '@platform/config/nest';
import { DatabaseFlagStore } from '../database-flag-store.ts';
import { FlagEvaluator } from '../flag-evaluator.ts';
import { FlagRules } from '../flag-rules.ts';
import { FlagStore } from '../flag-store.ts';
import { FlagStoreSelector } from '../flag-store-selector.ts';
import { FlagsConfig, type FlagsSettings } from '../flags.config.ts';
import { OpenFeatureFlagProvider } from '../openfeature-flag-provider.ts';
import { OpenFeatureRegistration } from './openfeature-registration.ts';

/** Options of `FlagsModule.forRoot`. */
export interface FlagsModuleOptions {
  /** The durable rules of the service. With them `FLAGS_STORE=database` reads them through the `flags` cache. */
  readonly rules?: Type<FlagRules> | Abstract<FlagRules>;
}

/**
 * `FlagStore` according to `FLAGS_STORE`, `FlagEvaluator` and the OpenFeature provider over the same rules, global for
 * the service. The provider is the process's OpenFeature provider once the application starts.
 */
@Module({})
export class FlagsModule {
  /** Cache namespace of the database rules. */
  static readonly CACHE_NAMESPACE = 'flags';

  /**
   * Registers the flag evaluator and its store.
   * @param options The durable rules of the service, if it keeps them.
   * @returns The global module.
   */
  static forRoot(options: FlagsModuleOptions = {}): DynamicModule {
    const { rules } = options;
    return {
      module: FlagsModule,
      global: true,
      imports: [
        ConfigModule.forFeature(FlagsConfig),
        ...(rules === undefined
          ? []
          : [
              CacheModule.forFeature({
                namespace: FlagsModule.CACHE_NAMESPACE,
              }),
            ]),
      ],
      providers: [
        rules === undefined
          ? FlagsModule.configuredStore()
          : FlagsModule.databaseStore(rules),
        {
          provide: FlagEvaluator,
          useFactory: (store: FlagStore) => new FlagEvaluator(store),
          inject: [FlagStore],
        },
        {
          provide: OpenFeatureFlagProvider,
          useFactory: (store: FlagStore) => new OpenFeatureFlagProvider(store),
          inject: [FlagStore],
        },
        {
          provide: OpenFeatureRegistration,
          useFactory: (provider: OpenFeatureFlagProvider) =>
            new OpenFeatureRegistration(provider),
          inject: [OpenFeatureFlagProvider],
        },
      ],
      exports: [FlagStore, FlagEvaluator, OpenFeatureFlagProvider],
    };
  }

  private static configuredStore(): Provider {
    return {
      provide: FlagStore,
      useFactory: (settings: FlagsSettings) =>
        new FlagStoreSelector().select(settings),
      inject: [FlagsConfig.token],
    };
  }

  private static databaseStore(
    rules: Type<FlagRules> | Abstract<FlagRules>,
  ): Provider {
    return {
      provide: FlagStore,
      useFactory: (
        settings: FlagsSettings,
        stored: FlagRules,
        cache: CacheAside,
      ) =>
        new FlagStoreSelector().select(
          settings,
          () => new DatabaseFlagStore(stored, cache, settings.FEATURE_FLAGS),
        ),
      inject: [
        FlagsConfig.token,
        rules,
        cacheAsideToken(FlagsModule.CACHE_NAMESPACE),
      ],
    };
  }
}
