import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AcceptAgreementUseCase } from './application/accept-agreement.use-case.ts';
import { ListAcceptancesUseCase } from './application/list-acceptances.use-case.ts';
import { ListAgreementsUseCase } from './application/list-agreements.use-case.ts';
import { PendingAgreementsUseCase } from './application/pending-agreements.use-case.ts';
import { PublishAgreementVersionUseCase } from './application/publish-agreement-version.use-case.ts';
import { RevokeAgreementUseCase } from './application/revoke-agreement.use-case.ts';
import { SubjectAcceptances } from './application/subject-acceptances.ts';
import { AgreementsTenantMoveManifest } from './adapters/agreements-tenant-move.manifest.ts';
import { AgreementEntity } from './adapters/entities/agreement.entity.ts';
import { AgreementVersionEntity } from './adapters/entities/agreement-version.entity.ts';
import { TenantAcceptanceEntity } from './adapters/entities/tenant-acceptance.entity.ts';
import { UserAcceptanceEntity } from './adapters/entities/user-acceptance.entity.ts';
import {
  agreementsModuleCatalogMigrations,
  agreementsModuleShardMigrations,
} from './adapters/migrations/index.ts';
import { TypeOrmAgreementCatalog } from './adapters/typeorm-agreement-catalog.ts';
import { TypeOrmTenantAcceptanceStore } from './adapters/typeorm-tenant-acceptance-store.ts';
import { TypeOrmUserAcceptanceStore } from './adapters/typeorm-user-acceptance-store.ts';
import { AgreementsController } from './handlers/agreements.controller.ts';
import { AgreementsInternalHandler } from './handlers/agreements.internal.ts';
import { AgreementCatalog } from './ports/agreement-catalog.ts';
import { TenantAcceptanceStore } from './ports/tenant-acceptance-store.ts';
import { UserAcceptanceStore } from './ports/user-acceptance-store.ts';

/** agreements module: versioned agreements in the catalog and acceptances in the shards. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [UserAcceptanceEntity, TenantAcceptanceEntity],
    }),
    PersistenceModule.forFeature({
      entities: [AgreementEntity, AgreementVersionEntity],
      catalog: true,
    }),
  ],
  controllers: [AgreementsController],
  providers: [
    { provide: AgreementCatalog, useClass: TypeOrmAgreementCatalog },
    { provide: UserAcceptanceStore, useClass: TypeOrmUserAcceptanceStore },
    { provide: TenantAcceptanceStore, useClass: TypeOrmTenantAcceptanceStore },
    SubjectAcceptances,
    PublishAgreementVersionUseCase,
    ListAgreementsUseCase,
    PendingAgreementsUseCase,
    AcceptAgreementUseCase,
    RevokeAgreementUseCase,
    ListAcceptancesUseCase,
    AgreementsInternalHandler,
  ],
})
export class AgreementsModule {
  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = agreementsModuleCatalogMigrations;

  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = agreementsModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new AgreementsTenantMoveManifest();
}
