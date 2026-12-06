import { ConfigurableModuleBuilder } from '@nestjs/common';
import { ResilienceRegistry } from '../resilience-registry.ts';
import type {
  ResilienceModuleExtras,
  ResilienceModuleOptions,
} from './resilience-module-options.ts';
import { ResilienceProviders } from './resilience.providers.ts';
import { RESILIENCE_OPTIONS } from './resilience-tokens.ts';

export const { ConfigurableModuleClass: ResilienceConfigurableModule } =
  new ConfigurableModuleBuilder<ResilienceModuleOptions>({
    optionsInjectionToken: RESILIENCE_OPTIONS,
  })
    .setClassMethodName('forRoot')
    .setExtras<ResilienceModuleExtras>(
      { isGlobal: true },
      (definition, extras) => ({
        ...definition,
        global: extras.isGlobal,
        providers: [
          ...(definition.providers ?? []),
          ...ResilienceProviders.build(extras),
        ],
        exports: [ResilienceRegistry],
      }),
    )
    .build();
