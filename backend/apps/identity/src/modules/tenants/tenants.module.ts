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
import { ApplyBillingStandingUseCase } from './application/apply-billing-standing.use-case.ts';
import { ChangeTenantStatusUseCase } from './application/change-tenant-status.use-case.ts';
import { ListTenantsUseCase } from './application/list-tenants.use-case.ts';
import { ListMyTenantsUseCase } from './application/list-my-tenants.use-case.ts';
import { ProvisionTenantUseCase } from './application/provision-tenant.use-case.ts';
import { SeedRegionTenantsUseCase } from './application/seed-region-tenants.use-case.ts';
import { StartTenantOnboardingUseCase } from './application/start-tenant-onboarding.use-case.ts';
import { TenantOnboardingSaga } from './application/sagas/tenant-onboarding/tenant-onboarding.saga.ts';
import { TenantDirectoryEntryFactory } from './application/tenant-directory-entry.factory.ts';
import { UpdateTenantUseCase } from './application/update-tenant.use-case.ts';
import { FollowerDirectories } from './ports/follower-directories.ts';
import { TenantPlacement } from './ports/tenant-placement.ts';
import { TenantCatalog } from './ports/tenant-catalog.ts';
import { TypeOrmTenantCatalog } from './adapters/typeorm-tenant-catalog.ts';
import { DirectoryTenantPlacement } from './adapters/directory-tenant-placement.ts';
import { InternalFollowerDirectories } from './adapters/internal-follower-directories.ts';
import { BillingStandingConsumer } from './handlers/billing-standing.consumer.ts';
import { TenantsController } from './handlers/tenants.controller.ts';
import { TenantsInternalHandler } from './handlers/tenants.internal.ts';

import { TenantsCoreModule } from './tenants-core.module.ts';
import { AccessCoreModule } from '../access/access-core.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import {
  tenantsShardMigrations,
  tenantsCatalogMigrations,
} from './adapters/migrations/index.ts';
import { TenantsTenantMoveManifest } from './adapters/tenants-tenant-move.manifest.ts';

/**
 * Tenants, slug, shard placement (identity's and the one it records in the other services), saga-based creation and
 * suspension.
 */
@Module({
  imports: [
    TenantsCoreModule,
    AccessCoreModule,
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
    { provide: TenantCatalog, useClass: TypeOrmTenantCatalog },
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
    ListMyTenantsUseCase,
    ListTenantsUseCase,
    SeedRegionTenantsUseCase,
    StartTenantOnboardingUseCase,
    TenantsInternalHandler,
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
