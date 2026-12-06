import { Module } from '@nestjs/common';
import { AccessCoreModule } from '../../modules/access/access-core.module.ts';
import { ApiKeysModule } from '../../modules/api-keys/api-keys.module.ts';
import { AccessFacadeGrantSource } from './access-facade-grant-source.ts';

/**
 * What `AuthModule` needs from identity's business modules: the access computed by `access` and the API keys resolved
 * by `api-keys`, both in process.
 */
@Module({
  imports: [AccessCoreModule, ApiKeysModule],
  providers: [AccessFacadeGrantSource],
  exports: [AccessFacadeGrantSource, ApiKeysModule],
})
export class IdentityAccessGrantsModule {}
