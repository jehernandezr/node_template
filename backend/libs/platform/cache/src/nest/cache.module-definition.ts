import { ConfigurableModuleBuilder } from '@nestjs/common';
import { CACHE_OPTIONS } from './cache-tokens.ts';
import { CacheProviders } from './cache.providers.ts';
import type {
  CacheModuleExtras,
  CacheModuleOptions,
} from './cache-module-options.ts';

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
