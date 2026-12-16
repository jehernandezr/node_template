import {
  Module,
  RequestMethod,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { AuthModule } from '@platform/auth/nest';
import {
  ValkeyAuthRevocationFeed,
  ValkeyAuthStateReader,
} from '@platform/adapters-valkey';
import { IdentityApiKeyResolver } from '../../modules/api-keys/index.ts';
import { SigningKeyJwksSource } from '../../modules/tokens/index.ts';
import { AccessFacadeGrantSource } from './access-facade-grant-source.ts';
import { CustomersFacadeGrantSource } from './customers-facade-grant-source.ts';
import { ClientIpMiddleware } from './client-ip.middleware.ts';
import { IdentityAccessGrantsModule } from './identity-access-grants.module.ts';
import { IdentityAuthSupportModule } from './identity-auth-support.module.ts';

/**
 * Token verification and the identity actor. Identity verifies its own tokens with its signing keys,
 * without downloading its JWKS, and resolves API keys with `api-keys` and customer permissions with `customers` in
 * process.
 */
@Module({
  imports: [
    IdentityAuthSupportModule,
    AuthModule.forRootAsync({
      imports: [IdentityAccessGrantsModule],
      useFactory: () => ({}),
      source: ValkeyAuthStateReader,
      feed: ValkeyAuthRevocationFeed,
      accessGrants: AccessFacadeGrantSource,
      customerGrants: CustomersFacadeGrantSource,
      jwks: SigningKeyJwksSource,
      apiKeyResolver: IdentityApiKeyResolver,
    }),
  ],
})
export class IdentityAuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(ClientIpMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
