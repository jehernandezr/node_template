import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AcceptanceCodes } from './application/acceptance-codes.ts';
import { IssueAcceptanceCodeUseCase } from './application/issue-acceptance-code.use-case.ts';
import { PurgeExpiredCodesUseCase } from './application/purge-expired-codes.use-case.ts';
import { PurgeExpiredCodesJob } from './handlers/purge-expired-codes.job.ts';
import { AcceptAgreementUseCase } from './application/accept-agreement.use-case.ts';
import { ListAcceptancesUseCase } from './application/list-acceptances.use-case.ts';
import { ListAgreementsUseCase } from './application/list-agreements.use-case.ts';
import { PendingAgreementsUseCase } from './application/pending-agreements.use-case.ts';
import { PublishAgreementVersionUseCase } from './application/publish-agreement-version.use-case.ts';
import { RevokeAgreementUseCase } from './application/revoke-agreement.use-case.ts';
import { SubjectAcceptances } from './application/subject-acceptances.ts';
import { AgreementsTenantMoveManifest } from './adapters/agreements-tenant-move.manifest.ts';
import { AcceptanceCodeEntity } from './adapters/entities/acceptance-code.entity.ts';
import { AgreementEntity } from './adapters/entities/agreement.entity.ts';
import { AgreementVersionEntity } from './adapters/entities/agreement-version.entity.ts';
import { TenantAcceptanceEntity } from './adapters/entities/tenant-acceptance.entity.ts';
import { UserAcceptanceEntity } from './adapters/entities/user-acceptance.entity.ts';
import {
  agreementsModuleCatalogMigrations,
  agreementsModuleShardMigrations,
} from './adapters/migrations/index.ts';
import { IdentityDeviceSignatures } from './adapters/identity-device-signatures.ts';
import { FilesEvidenceArchive } from './adapters/files-evidence-archive.ts';
import { ArchiveEvidenceUseCase } from './application/archive-evidence.use-case.ts';
import { EvidenceConsumer } from './handlers/evidence.consumer.ts';
import { EvidenceArchive } from './ports/evidence-archive.ts';
import { NotificationsAcceptanceCodeMailer } from './adapters/notifications-acceptance-code-mailer.ts';
import { TypeOrmAcceptanceCodeStore } from './adapters/typeorm-acceptance-code-store.ts';
import { TypeOrmAgreementCatalog } from './adapters/typeorm-agreement-catalog.ts';
import { TypeOrmTenantAcceptanceStore } from './adapters/typeorm-tenant-acceptance-store.ts';
import { TypeOrmUserAcceptanceStore } from './adapters/typeorm-user-acceptance-store.ts';
import { AgreementsController } from './handlers/agreements.controller.ts';
import { AgreementsInternalHandler } from './handlers/agreements.internal.ts';
import { AcceptanceCodeMailer } from './ports/acceptance-code-mailer.ts';
import { AcceptanceCodeStore } from './ports/acceptance-code-store.ts';
import { AgreementCatalog } from './ports/agreement-catalog.ts';
import { DeviceSignatures } from './ports/device-signatures.ts';
import { TenantAcceptanceStore } from './ports/tenant-acceptance-store.ts';
import { UserAcceptanceStore } from './ports/user-acceptance-store.ts';

/** agreements module: versioned agreements in the catalog and acceptances in the shards. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [
        UserAcceptanceEntity,
        TenantAcceptanceEntity,
        AcceptanceCodeEntity,
      ],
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
    { provide: AcceptanceCodeStore, useClass: TypeOrmAcceptanceCodeStore },
    {
      provide: AcceptanceCodeMailer,
      useClass: NotificationsAcceptanceCodeMailer,
    },
    { provide: DeviceSignatures, useClass: IdentityDeviceSignatures },
    { provide: EvidenceArchive, useClass: FilesEvidenceArchive },
    SubjectAcceptances,
    AcceptanceCodes,
    IssueAcceptanceCodeUseCase,
    PurgeExpiredCodesUseCase,
    PurgeExpiredCodesJob,
    ArchiveEvidenceUseCase,
    EvidenceConsumer,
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
