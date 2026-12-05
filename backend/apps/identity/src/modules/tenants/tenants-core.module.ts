import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { LocalTenantsFacade } from './application/local-tenants.facade.js';
import { RelocateTenantUseCase } from './application/use-cases/relocate-tenant.use-case.js';
import { TenantReader } from './application/tenant-reader.js';
import { TenantsFacade } from './application/tenants.facade.js';
import { EntitlementsProvider } from './domain/ports/entitlements-provider.js';
import { TenantDirectory } from './domain/ports/tenant-directory.js';
import { TenantRepository } from './domain/ports/tenant.repository.js';
import { PlanEntitlementsProvider } from './adapters/plan/plan-entitlements-provider.js';
import { TenantLookupEntity } from './adapters/persistence/entities/tenant-lookup.entity.js';
import { TenantEntity } from './adapters/persistence/entities/tenant.entity.js';
import { TypeOrmTenantDirectory } from './adapters/persistence/typeorm-tenant-directory.js';
import { TypeOrmTenantRepository } from './adapters/persistence/typeorm-tenant.repository.js';

/**
 * The part of `Tenants` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [TenantEntity],
      sharding: { key: ShardKey.Tenant },
    }),
    PersistenceModule.forFeature({
      entities: [TenantLookupEntity],
      catalog: true,
    }),
  ],
  providers: [
    { provide: TenantRepository, useClass: TypeOrmTenantRepository },
    { provide: TenantDirectory, useClass: TypeOrmTenantDirectory },
    { provide: EntitlementsProvider, useClass: PlanEntitlementsProvider },
    TenantReader,
    RelocateTenantUseCase,
    { provide: TenantsFacade, useClass: LocalTenantsFacade },
  ],
  exports: [
    TenantRepository,
    TenantDirectory,
    EntitlementsProvider,
    TenantReader,
    RelocateTenantUseCase,
    TenantsFacade,
  ],
})
export class TenantsCoreModule {}
