import { Module, type DynamicModule } from '@nestjs/common';
import type {
  RateLimitModuleExtras,
  RateLimitModuleOptions,
} from './rate-limit-module-options.ts';
import { ConfigurableModuleBuilder } from '@nestjs/common';
import { RateLimiter } from '../rate-limiter.ts';
import { StrictRateLimiter } from '../strict-rate-limiter.ts';
import { RateLimitKeyResolver } from './rate-limit-key-resolver.ts';
import { RATE_LIMIT_OPTIONS } from './rate-limit-tokens.ts';
import { RateLimitGuard } from './rate-limit.guard.ts';
import { RateLimitProviders } from './rate-limit.providers.ts';

export const { ConfigurableModuleClass: RateLimitConfigurableModule } =
  new ConfigurableModuleBuilder<RateLimitModuleOptions>({
    optionsInjectionToken: RATE_LIMIT_OPTIONS,
  })
    .setClassMethodName('forRoot')
    .setExtras<RateLimitModuleExtras>(
      { isGlobal: true },
      (definition, extras) => ({
        ...definition,
        global: extras.isGlobal,
        providers: [
          ...(definition.providers ?? []),
          ...RateLimitProviders.build(extras),
        ],
        exports: [
          RateLimiter,
          StrictRateLimiter,
          RateLimitGuard,
          RateLimitKeyResolver,
        ],
      }),
    )
    .build();

/** Rate limit module: the limiter, the guard and the key resolver. */
@Module({})
export class RateLimitModule extends RateLimitConfigurableModule {
  static override forRoot(
    options: RateLimitModuleOptions & Partial<RateLimitModuleExtras> = {},
  ): DynamicModule {
    return super.forRoot(options);
  }
}
