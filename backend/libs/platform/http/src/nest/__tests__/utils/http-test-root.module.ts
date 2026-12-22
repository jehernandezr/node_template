import { KernelModule } from '@platform/kernel/nest';
import { Module, type DynamicModule, type Type } from '@nestjs/common';
import { AuthModule } from '@platform/auth/nest';
import {
  FakeAccessGrantSource,
  FakeApiKeyResolver,
  InMemoryAuthState,
  TestKeyPair,
} from '@platform/auth/test-utils';
import { StaticJwksKeySource } from '@platform/auth/test-utils';
import { ConfigModule } from '@platform/config/nest';
import { ObservabilityModule } from '@platform/observability/nest';
import { RateLimitModule } from '@platform/rate-limit/nest';
import type { ServiceContract, ErrorCatalogEntry } from '@contracts/platform';
import { HttpModule } from '../../http.module.ts';
import { AuthDoublesModule } from './auth-doubles.module.ts';
import { IdempotencyDoublesModule } from './idempotency-doubles.module.ts';
import { WebhookDoublesModule } from './webhook-doubles.module.ts';

/** Root module of the test app: configuration, observability, auth with doubles and the HTTP entry. */
@Module({})
export class HttpTestRootModule {
  static forRoot(params: {
    readonly keys: TestKeyPair;
    readonly controllers: Type<unknown>[];
    readonly contract: ServiceContract;
    readonly catalogs: readonly (readonly ErrorCatalogEntry[])[];
    readonly env: Record<string, string>;
    readonly validateOutput?: boolean;
    readonly rawBodyPaths?: readonly string[];
  }): DynamicModule {
    return {
      module: HttpTestRootModule,
      imports: [
        KernelModule,
        ConfigModule.forRoot({
          env: {
            SERVICE_NAME: 'demo',
            AUTH_ISSUER: 'https://identity.test',
            OTEL_SDK_DISABLED: 'true',
            WEB_ORIGINS: 'https://app.test',
            ...params.env,
          },
        }),
        ObservabilityModule.forRoot(),
        AuthDoublesModule.forKeys(params.keys),
        AuthModule.forRoot({
          source: InMemoryAuthState,
          feed: InMemoryAuthState,
          accessGrants: FakeAccessGrantSource,
          apiKeyResolver: FakeApiKeyResolver,
          jwks: StaticJwksKeySource,
        }),
        RateLimitModule.forRoot({}),
        IdempotencyDoublesModule,
        WebhookDoublesModule,
        HttpModule.forRoot({
          contract: params.contract,
          webhookSources: WebhookDoublesModule.SOURCES,
          catalogs: params.catalogs,
          validateOutput: params.validateOutput,
          rawBodyPaths: params.rawBodyPaths,
        }),
      ],
      controllers: params.controllers,
    };
  }
}
