import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { ApiKeysFacade } from './application/api-keys.facade.js';
import { AuthenticateApiKeyUseCase } from './application/use-cases/authenticate-api-key.use-case.js';
import { LocalApiKeysFacade } from './application/local-api-keys.facade.js';
import { FlushApiKeyUsageJob } from './handlers/jobs/flush-api-key-usage.job.js';
import { FlushApiKeyUsageUseCase } from './application/use-cases/flush-api-key-usage.use-case.js';
import { GrantablePermissions } from './application/grantable-permissions.js';
import { ManageApiKeysUseCase } from './application/use-cases/manage-api-keys.use-case.js';
import { ManageServiceAccountsUseCase } from './application/use-cases/manage-service-accounts.use-case.js';
import { ApiKeyDirectory } from './domain/ports/api-key-directory.js';
import { ApiKeyRepository } from './domain/ports/api-key.repository.js';
import { ApiKeySecretHasher } from './domain/ports/api-key-secret-hasher.js';
import { ApiKeyUsageBuffer } from './domain/ports/api-key-usage-buffer.js';
import { EphemeralApiKeyUsageBuffer } from './adapters/ephemeral/ephemeral-api-key-usage-buffer.js';
import { HmacApiKeySecretHasher } from './adapters/crypto/hmac-api-key-secret-hasher.js';
import { IdentityApiKeyResolver } from './adapters/auth/identity-api-key-resolver.js';
import { ApiKeyLookupEntity } from './adapters/persistence/entities/api-key-lookup.entity.js';
import { ApiKeyEntity } from './adapters/persistence/entities/api-key.entity.js';
import { ServiceAccountEntity } from './adapters/persistence/entities/service-account.entity.js';
import { TypeOrmApiKeyDirectory } from './adapters/persistence/typeorm-api-key-directory.js';
import { TypeOrmApiKeyRepository } from './adapters/persistence/typeorm-api-key.repository.js';
import { ApiKeysController } from './handlers/http/api-keys.controller.js';
import { ApiKeysInternalOperations } from './handlers/internal/api-keys.internal-operations.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { AuthenticationModule } from '../authentication/authentication.module.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';
import {
  apiKeysShardMigrations,
  apiKeysCatalogMigrations,
} from './adapters/persistence/migrations/index.js';
import { ApiKeysTenantMoveManifest } from './adapters/persistence/api-keys-tenant-move.manifest.js';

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
      sharding: { key: ShardKey.Tenant },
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
    ApiKeysInternalOperations,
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
