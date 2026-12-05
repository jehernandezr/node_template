import { Module } from '@nestjs/common';
import { identityContract } from '@contracts/identity';
import { TypeOrmDirectoryStore } from '@platform/adapters-postgres';
import { ConfigModule } from '@platform/config/nest';
import { SagaModule } from '@platform/saga/nest';
import { LeastLoadedPlacementPolicy, TenantPlacer } from '@platform/sharding';
import {
  TenantMoveConfig,
  TenantMoveTargets,
  TenantShardGroups,
  type TenantMoveSettings,
} from '@platform/tenant-move';
import { ApplyBillingStandingUseCase } from './application/use-cases/apply-billing-standing.use-case.js';
import { ChangeTenantStatusUseCase } from './application/use-cases/change-tenant-status.use-case.js';
import { ListMyTenantsQuery } from './application/queries/list-my-tenants.query.js';
import { ProvisionTenantUseCase } from './application/use-cases/provision-tenant.use-case.js';
import { SeedRegionTenantsUseCase } from './application/use-cases/seed-region-tenants.use-case.js';
import { StartTenantOnboardingUseCase } from './application/use-cases/start-tenant-onboarding.use-case.js';
import { TenantOnboardingSaga } from './application/sagas/tenant-onboarding/tenant-onboarding.saga.js';
import { TenantDirectoryEntryFactory } from './application/tenant-directory-entry.factory.js';
import { UpdateTenantUseCase } from './application/use-cases/update-tenant.use-case.js';
import { FollowerDirectories } from './domain/ports/follower-directories.js';
import { TenantPlacement } from './domain/ports/tenant-placement.js';
import { DirectoryTenantPlacement } from './adapters/persistence/directory-tenant-placement.js';
import { InternalFollowerDirectories } from './adapters/internal-api/internal-follower-directories.js';
import { BillingStandingConsumer } from './handlers/events/billing-standing.consumer.js';
import { TenantsController } from './handlers/http/tenants.controller.js';
import { TenantsInternalOperations } from './handlers/internal/tenants.internal-operations.js';

import { TenantsCoreModule } from './tenants-core.module.js';
import { AccessCoreModule } from '../access/access-core.module.js';
import { SagasModule } from '../sagas/sagas.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import {
  tenantsShardMigrations,
  tenantsCatalogMigrations,
} from './adapters/persistence/migrations/index.js';
import { TenantsTenantMoveManifest } from './adapters/persistence/tenants-tenant-move.manifest.js';

/**
 * Tenants, slug, shard placement (identity's and the one it records in the other services), saga-based creation and
 * suspension.
 */
@Module({
  imports: [
    TenantsCoreModule,
    AccessCoreModule,
    SagasModule,
    UsersCoreModule,
    SagaModule.forFeature([TenantOnboardingSaga]),
    ConfigModule.forFeature(TenantMoveConfig),
  ],
  controllers: [TenantsController],
  providers: [
    {
      provide: TenantPlacer,
      useFactory: (directory: TypeOrmDirectoryStore) =>
        new TenantPlacer(new LeastLoadedPlacementPolicy(), directory),
      inject: [TypeOrmDirectoryStore],
    },
    { provide: TenantPlacement, useClass: DirectoryTenantPlacement },
    { provide: FollowerDirectories, useClass: InternalFollowerDirectories },
    {
      provide: TenantShardGroups,
      useFactory: (settings: TenantMoveSettings) =>
        new TenantShardGroups(
          identityContract.service,
          new TenantMoveTargets(settings.TENANT_MOVE_TARGETS),
        ),
      inject: [TenantMoveConfig.token],
    },
    TenantDirectoryEntryFactory,
    ProvisionTenantUseCase,
    ChangeTenantStatusUseCase,
    ApplyBillingStandingUseCase,
    UpdateTenantUseCase,
    ListMyTenantsQuery,
    SeedRegionTenantsUseCase,
    StartTenantOnboardingUseCase,
    TenantsInternalOperations,
    BillingStandingConsumer,
  ],
  exports: [SeedRegionTenantsUseCase],
})
export class TenantsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = tenantsShardMigrations;

  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = tenantsCatalogMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new TenantsTenantMoveManifest();
}
