import { Global, Module } from '@nestjs/common';
import { FakeAccessGrantSource } from '../../../__tests__/utils/fake-access-grant-source.ts';
import { FakeApiKeyResolver } from '../../../__tests__/utils/fake-api-key-resolver.ts';
import { InMemoryAuthState } from '../../../__tests__/utils/in-memory-auth-state.ts';
import { StaticJwksKeySource } from '../../../__tests__/utils/static-jwks-key-source.ts';

/** Empty verification keys: enough for the module to compile. */
export class StaticKeys extends StaticJwksKeySource {
  constructor() {
    super(new Map());
  }
}

/**
 * Global module of doubles that plays the role of `ValkeyModule` in a real service:
 * exposes the state, the revocation notices and the grant source.
 */
@Global()
@Module({
  providers: [
    InMemoryAuthState,
    FakeAccessGrantSource,
    FakeApiKeyResolver,
    StaticKeys,
  ],
  exports: [
    InMemoryAuthState,
    FakeAccessGrantSource,
    FakeApiKeyResolver,
    StaticKeys,
  ],
})
export class AuthTestInfra {}
