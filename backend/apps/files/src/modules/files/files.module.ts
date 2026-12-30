import { Module } from '@nestjs/common';
import { S3FileStorageFactory } from '@platform/adapters-aws';
import {
  FileStorage,
  MalwareScanner,
  RegionFileCopier,
  ServedLinks,
} from '@platform/files';
import { ServedLinksController } from '@platform/files/nest';
import { Clock } from '@platform/kernel';
import { PersistenceModule } from '@platform/persistence/nest';
import { ServiceRegions } from '@platform/service';
import { FilesSettings } from '../../files.settings.ts';
import { FileRecordEntity } from './adapters/entities/file-record.entity.ts';
import { FileStorageSelector } from './adapters/file-storage-selector.ts';
import { FilesTenantMoveManifest } from './adapters/files-tenant-move.manifest.ts';
import { filesModuleShardMigrations } from './adapters/migrations/index.ts';
import { TypeOrmFileMaintenance } from './adapters/typeorm-file-maintenance.ts';
import { TypeOrmFileRecordRepository } from './adapters/typeorm-file-record.repository.ts';
import { CompleteStoredObjectUseCase } from './application/complete-stored-object.use-case.ts';
import { CompleteUploadUseCase } from './application/complete-upload.use-case.ts';
import { CreateUploadIntentUseCase } from './application/create-upload-intent.use-case.ts';
import { ExpireAbandonedUploadsUseCase } from './application/expire-abandoned-uploads.use-case.ts';
import { PurgeErasedUploadersUseCase } from './application/purge-erased-uploaders.use-case.ts';
import { ReportStorageUsageUseCase } from './application/report-storage-usage.use-case.ts';
import { DeleteRetainedFilesUseCase } from './application/delete-retained-files.use-case.ts';
import { DeleteFileUseCase } from './application/delete-file.use-case.ts';
import { EraseTenantFilesUseCase } from './application/erase-tenant-files.use-case.ts';
import { RelocateTenantFilesUseCase } from './application/relocate-tenant-files.use-case.ts';
import { ResolveMalwareScansUseCase } from './application/resolve-malware-scans.use-case.ts';
import { GetDownloadLinkUseCase } from './application/get-download-link.use-case.ts';
import { GetFileUseCase } from './application/get-file.use-case.ts';
import { StoreDocumentUseCase } from './application/store-document.use-case.ts';
import { ExpireAbandonedUploadsJob } from './handlers/expire-abandoned-uploads.job.ts';
import { FilesInternalHandler } from './handlers/files.internal.ts';
import { PurgeErasedUploadersJob } from './handlers/purge-erased-uploaders.job.ts';
import { ReportStorageUsageJob } from './handlers/report-storage-usage.job.ts';
import { DeleteRetainedFilesJob } from './handlers/delete-retained-files.job.ts';
import { ResolveMalwareScansJob } from './handlers/resolve-malware-scans.job.ts';
import { FilesController } from './handlers/files.controller.ts';
import { StorageEventsConsumer } from './handlers/storage-events.consumer.ts';
import { FileMaintenance } from './ports/file-maintenance.ts';
import { FileRecordRepository } from './ports/file-record.repository.ts';

/**
 * files module: the file records, their use cases, the storage `FILES_STORAGE`
 * names, the malware scanner `FILES_MALWARE_SCAN` names and the copier of a tenant's bytes to another region. With `memory` it also serves its own signed links. `ServedLinksController`
 * is registered first: otherwise `GET /v1/files/{fileId}` takes `/v1/files/links`.
 */
@Module({
  imports: [PersistenceModule.forFeature({ entities: [FileRecordEntity] })],
  controllers: [ServedLinksController, FilesController],
  providers: [
    FilesSettings,
    { provide: FileRecordRepository, useClass: TypeOrmFileRecordRepository },
    { provide: FileMaintenance, useClass: TypeOrmFileMaintenance },
    {
      provide: FileStorageSelector,
      useFactory: (s3: S3FileStorageFactory | undefined, clock: Clock) =>
        new FileStorageSelector(s3, clock),
      inject: [{ token: S3FileStorageFactory, optional: true }, Clock],
    },
    {
      provide: ServedLinks,
      useFactory: (selector: FileStorageSelector, settings: FilesSettings) =>
        selector.links(settings.values),
      inject: [FileStorageSelector, FilesSettings],
    },
    {
      provide: FileStorage,
      useFactory: (
        selector: FileStorageSelector,
        settings: FilesSettings,
        links: ServedLinks | null,
      ) => selector.select(settings.values, links),
      inject: [FileStorageSelector, FilesSettings, ServedLinks],
    },
    {
      provide: RegionFileCopier,
      useFactory: (
        selector: FileStorageSelector,
        settings: FilesSettings,
        regions: ServiceRegions,
        storage: FileStorage,
      ) => selector.copier(settings.values, regions.current(), storage),
      inject: [FileStorageSelector, FilesSettings, ServiceRegions, FileStorage],
    },
    RelocateTenantFilesUseCase,
    EraseTenantFilesUseCase,
    {
      provide: MalwareScanner,
      useFactory: (selector: FileStorageSelector, settings: FilesSettings) =>
        selector.scanner(settings.values),
      inject: [FileStorageSelector, FilesSettings],
    },
    CreateUploadIntentUseCase,
    CompleteUploadUseCase,
    CompleteStoredObjectUseCase,
    StorageEventsConsumer,
    ResolveMalwareScansUseCase,
    ResolveMalwareScansJob,
    GetFileUseCase,
    GetDownloadLinkUseCase,
    DeleteFileUseCase,
    StoreDocumentUseCase,
    ExpireAbandonedUploadsUseCase,
    ExpireAbandonedUploadsJob,
    PurgeErasedUploadersUseCase,
    PurgeErasedUploadersJob,
    FilesInternalHandler,
    ReportStorageUsageUseCase,
    ReportStorageUsageJob,
    DeleteRetainedFilesUseCase,
    DeleteRetainedFilesJob,
  ],
  exports: [RelocateTenantFilesUseCase, EraseTenantFilesUseCase],
})
export class FilesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = filesModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new FilesTenantMoveManifest();
}
