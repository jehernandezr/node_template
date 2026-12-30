import { Module, type DynamicModule } from '@nestjs/common';
import { ResilienceRegistry } from '../resilience-registry.ts';
import {
  type ResilienceFeatureOptions,
  type ResilienceModuleExtras,
  type ResilienceModuleOptions,
} from './resilience-module-options.ts';
import { ResilienceFeatureModule } from './resilience-feature.module.ts';
import { policyRegistrationToken } from './resilience-tokens.ts';
import { ConfigurableModuleBuilder } from '@nestjs/common';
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

/** NestJS resilience module: provides one `ResilienceRegistry` per application. */
@Module({})
export class ResilienceModule extends ResilienceConfigurableModule {
  static override forRoot(
    options: ResilienceModuleOptions & Partial<ResilienceModuleExtras> = {},
  ): DynamicModule {
    return super.forRoot(options);
  }

  /**
   * Registers a service's policy. Registration happens when the
   * module is created, so a misconfigured policy fails at startup.
   * @param feature Policy name and configuration.
   * @returns The module.
   */
  static forFeature(feature: ResilienceFeatureOptions): DynamicModule {
    const token = policyRegistrationToken(feature.name);
    return {
      module: ResilienceFeatureModule,
      providers: [
        {
          provide: token,
          useFactory: (registry: ResilienceRegistry) => {
            registry.register(feature.name, feature.policy);
            return feature.name;
          },
          inject: [ResilienceRegistry],
        },
      ],
      exports: [token],
    };
  }
}
