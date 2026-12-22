import {
  Inject,
  Module,
  RequestMethod,
  type DynamicModule,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { ConfigModule } from '@platform/config/nest';
import { ServiceConfig } from '@platform/config';
import { RequestContextMiddleware } from '@platform/observability/nest';
import { HttpConfig } from '../http.config.ts';
import type { HttpModuleOptions } from './http-module-options.ts';
import { HttpProviders } from './http.providers.ts';
import { HTTP_OPTIONS } from './http.tokens.ts';
import { JsonBodyPolicyMiddleware } from './json-body-policy.middleware.ts';
import { LoadSheddingMiddleware } from './load-shedding.middleware.ts';
import { OriginPolicyMiddleware } from './origin-policy.middleware.ts';
import { SecurityHeadersMiddleware } from './security-headers.middleware.ts';

/**
 * HTTP entry of a service on NestJS: middlewares, guard, interceptors, pipe and filter
 * of the contract-driven route. It is global and requires `ObservabilityModule`, `AuthModule` and
 * `RateLimitModule`.
 */
@Module({})
export class HttpModule implements NestModule {
  constructor(
    @Inject(HTTP_OPTIONS) private readonly options: HttpModuleOptions,
  ) {}

  /**
   * Registers the contract routes, errors, rate limits and HTTP adapters.
   * @param options Contract, error catalogs and adapters.
   * @returns The module.
   */
  static forRoot(options: HttpModuleOptions): DynamicModule {
    return {
      module: HttpModule,
      global: true,
      imports: [
        ConfigModule.forFeature(HttpConfig),
        ConfigModule.forFeature(ServiceConfig),
        DiscoveryModule,
      ],
      providers: [
        { provide: HTTP_OPTIONS, useValue: options },
        ...HttpProviders.build(options),
      ],
      exports: HttpProviders.exports(),
    };
  }

  /**
   * Registers, in this order, `RequestContextMiddleware`, `SecurityHeadersMiddleware`, `LoadSheddingMiddleware`,
   * `OriginPolicyMiddleware` and `JsonBodyPolicyMiddleware` on all routes; the last one skips `rawBodyPaths`.
   */
  configure(consumer: MiddlewareConsumer): void {
    const everyRoute = { path: '{*path}', method: RequestMethod.ALL };
    consumer
      .apply(
        RequestContextMiddleware,
        SecurityHeadersMiddleware,
        LoadSheddingMiddleware,
        OriginPolicyMiddleware,
      )
      .forRoutes(everyRoute);
    consumer
      .apply(JsonBodyPolicyMiddleware)
      .exclude(
        ...(this.options.rawBodyPaths ?? []).map((path) => ({
          path,
          method: RequestMethod.ALL,
        })),
      )
      .forRoutes(everyRoute);
  }
}
