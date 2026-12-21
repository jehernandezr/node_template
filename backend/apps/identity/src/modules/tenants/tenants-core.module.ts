import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalTenantsFacade } from './application/local-tenants.facade.ts';
import { RelocateTenantUseCase } from './application/relocate-tenant.use-case.ts';
import { TenantReader } from './application/tenant-reader.ts';
import { TenantsFacade } from './application/tenants.facade.ts';
import { EntitlementsProvider } from './ports/entitlements-provider.ts';
import { TenantDirectory } from './ports/tenant-directory.ts';
import { TenantRepository } from './ports/tenant.repository.ts';
import { PlanEntitlementsProvider } from './adapters/plan-entitlements-provider.ts';
import { TenantLookupEntity } from './adapters/entities/tenant-lookup.entity.ts';
import { TenantEntity } from './adapters/entities/tenant.entity.ts';
import { TypeOrmTenantDirectory } from './adapters/typeorm-tenant-directory.ts';
import { TypeOrmTenantRepository } from './adapters/typeorm-tenant.repository.ts';
import { TypeOrmTenantCatalog } from './adapters/typeorm-tenant-catalog.ts';
import { TenantCatalog } from './ports/tenant-catalog.ts';

/**
 * The part of `Tenants` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [TenantEntity],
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
    { provide: TenantCatalog, useClass: TypeOrmTenantCatalog },
    { provide: TenantsFacade, useClass: LocalTenantsFacade },
  ],
  exports: [
    TenantRepository,
    TenantDirectory,
    EntitlementsProvider,
    TenantReader,
    RelocateTenantUseCase,
    TenantCatalog,
    TenantsFacade,
  ],
})
export class TenantsCoreModule {}
