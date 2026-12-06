import { Module, type DynamicModule } from '@nestjs/common';
import { ResilienceRegistry } from '../resilience-registry.ts';
import {
  type ResilienceFeatureOptions,
  type ResilienceModuleExtras,
  type ResilienceModuleOptions,
} from './resilience-module-options.ts';
import { ResilienceConfigurableModule } from './resilience.module-definition.ts';
import { ResilienceFeatureModule } from './resilience-feature.module.ts';
import { policyRegistrationToken } from './resilience-tokens.ts';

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
