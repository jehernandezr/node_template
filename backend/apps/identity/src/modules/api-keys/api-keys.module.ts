import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ApiKeysFacade } from './application/api-keys.facade.ts';
import { AuthenticateApiKeyUseCase } from './application/authenticate-api-key.use-case.ts';
import { LocalApiKeysFacade } from './application/local-api-keys.facade.ts';
import { FlushApiKeyUsageJob } from './handlers/flush-api-key-usage.job.ts';
import { FlushApiKeyUsageUseCase } from './application/flush-api-key-usage.use-case.ts';
import { GrantablePermissions } from './application/grantable-permissions.ts';
import { ManageApiKeysUseCase } from './application/manage-api-keys.use-case.ts';
import { ManageServiceAccountsUseCase } from './application/manage-service-accounts.use-case.ts';
import { ApiKeyDirectory } from './ports/api-key-directory.ts';
import { ApiKeyRepository } from './ports/api-key.repository.ts';
import { ApiKeySecretHasher } from './ports/api-key-secret-hasher.ts';
import { ApiKeyUsageBuffer } from './ports/api-key-usage-buffer.ts';
import { EphemeralApiKeyUsageBuffer } from './adapters/ephemeral-api-key-usage-buffer.ts';
import { HmacApiKeySecretHasher } from './adapters/hmac-api-key-secret-hasher.ts';
import { IdentityApiKeyResolver } from './adapters/identity-api-key-resolver.ts';
import { ApiKeyLookupEntity } from './adapters/entities/api-key-lookup.entity.ts';
import { ApiKeyEntity } from './adapters/entities/api-key.entity.ts';
import { ServiceAccountEntity } from './adapters/entities/service-account.entity.ts';
import { TypeOrmApiKeyDirectory } from './adapters/typeorm-api-key-directory.ts';
import { TypeOrmApiKeyRepository } from './adapters/typeorm-api-key.repository.ts';
import { ApiKeysController } from './handlers/api-keys.controller.ts';
import { ApiKeysInternalHandler } from './handlers/api-keys.internal.ts';

import { AccessCoreModule } from '../access/access-core.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import {
  apiKeysShardMigrations,
  apiKeysCatalogMigrations,
} from './adapters/migrations/index.ts';
import { ApiKeysTenantMoveManifest } from './adapters/api-keys-tenant-move.manifest.ts';

/**
 * Service accounts and API keys. It exports `IdentityApiKeyResolver`, which identity's verification uses to validate
 * keys in process, and its facade.
 */
@Module({
  imports: [
    AccessCoreModule,
    AuthenticationModule,
    TenantsCoreModule,
    PersistenceModule.forFeature({
      entities: [ServiceAccountEntity, ApiKeyEntity],
    }),
    PersistenceModule.forFeature({
      entities: [ApiKeyLookupEntity],
      catalog: true,
    }),
  ],
  controllers: [ApiKeysController],
  providers: [
    { provide: ApiKeyRepository, useClass: TypeOrmApiKeyRepository },
    { provide: ApiKeyDirectory, useClass: TypeOrmApiKeyDirectory },
    { provide: ApiKeysFacade, useClass: LocalApiKeysFacade },
    { provide: ApiKeySecretHasher, useClass: HmacApiKeySecretHasher },
    { provide: ApiKeyUsageBuffer, useClass: EphemeralApiKeyUsageBuffer },
    FlushApiKeyUsageJob,
    FlushApiKeyUsageUseCase,
    GrantablePermissions,
    ManageServiceAccountsUseCase,
    ManageApiKeysUseCase,
    AuthenticateApiKeyUseCase,
    IdentityApiKeyResolver,
    ApiKeysInternalHandler,
  ],
  exports: [IdentityApiKeyResolver, ApiKeysFacade],
})
export class ApiKeysModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = apiKeysShardMigrations;

  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = apiKeysCatalogMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new ApiKeysTenantMoveManifest();
}
