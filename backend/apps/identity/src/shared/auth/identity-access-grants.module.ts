import { Module } from '@nestjs/common';
import { AccessCoreModule } from '../../modules/access/access-core.module.ts';
import { ApiKeysModule } from '../../modules/api-keys/api-keys.module.ts';
import { CustomersCoreModule } from '../../modules/customers/customers-core.module.ts';
import { AccessFacadeGrantSource } from './access-facade-grant-source.ts';
import { CustomersFacadeGrantSource } from './customers-facade-grant-source.ts';

/**
 * What `AuthModule` needs from identity's business modules: the access computed by `access`, the customer permissions
 * computed by `customers` and the API keys resolved by `api-keys`, all in process.
 */
@Module({
  imports: [AccessCoreModule, ApiKeysModule, CustomersCoreModule],
  providers: [AccessFacadeGrantSource, CustomersFacadeGrantSource],
  exports: [AccessFacadeGrantSource, CustomersFacadeGrantSource, ApiKeysModule],
})
export class IdentityAccessGrantsModule {}
