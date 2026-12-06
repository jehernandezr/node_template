import { Global, Module } from '@nestjs/common';
import { FakeAccessGrantSource } from '@platform/auth/test-utils';
import { EmptyJwksKeySource } from './empty-jwks-key-source.ts';

/** What a service gives `AuthModule` besides the Valkey adapters: its grant source and its verification keys. */
@Global()
@Module({
  providers: [FakeAccessGrantSource, EmptyJwksKeySource],
  exports: [FakeAccessGrantSource, EmptyJwksKeySource],
})
export class AuthSourcesTestModule {}
