import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import {
  FilesLimits,
  RecordRetentionYears,
} from './constants/files.constants.ts';
import { FileRejection, FileStatus, RecordClass } from './enums/files.enum.ts';
import {
  FilesCommand,
  FilesErrorCode,
  FilesEvent,
  FilesQueue,
  FilesRoute,
  FilesRpc,
  FilesTopic,
} from './enums/identifiers.enum.ts';
import { filesErrorCatalog } from './errors/files-error-catalog.ts';
import {
  FileDeletedEvent,
  FileReadyEvent,
  FilesEventsTopic,
  FilesStorageQueue,
  StorageObjectCreatedCommand,
} from './events/index.ts';
import * as http from './http/index.ts';
import * as internal from './internal/index.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of files, with their exact type to register and call them. */
export const FilesTenantMoveRpcs = defineTenantMoveRpcs('files');

/** The scheduled job RPCs of files, with their exact type to register and call them. */
export const FilesScheduledJobRpcs = defineScheduledJobRpcs('files');

/** The feature flag RPCs of files, with their exact type to register and call them. */
export const FilesFeatureFlagRpcs = defineFeatureFlagRpcs('files');

/** The tenant directory RPCs of files, with their exact type to register and call them. */
export const FilesTenantDirectoryRpcs = defineTenantDirectoryRpcs('files');

/** The files tenant directory describe call, with its exact type to register and call it. */
export const FilesTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('files');

/** Contract of the files service: upload intents, file metadata, signed links and events. */
export const filesContract = defineServiceContract({
  service: 'files',
  description:
    'Organization files: upload through signed links, metadata, downloads, deletion and the events other services consume.',
  enums: {
    FileStatus,
    FileRejection,
    RecordClass,
    FilesErrorCode,
    FilesRoute,
    FilesRpc,
    FilesEvent,
    FilesCommand,
    FilesTopic,
    FilesQueue,
  },
  constants: { FilesLimits, RecordRetentionYears },
  schemas: {
    FileStatus: schemas.FileStatusSchema,
    FileRejection: schemas.FileRejectionSchema,
    RecordClass: schemas.RecordClassSchema,
    StoredFileView: schemas.StoredFileViewSchema,
    CreateUploadIntentRequest: schemas.CreateUploadIntentRequestSchema,
    FileLinkHeader: schemas.FileLinkHeaderSchema,
    FileLink: schemas.FileLinkSchema,
    UploadIntent: schemas.UploadIntentSchema,
    FileRequest: schemas.FileRequestSchema,
    FileReadyPayload: schemas.FileReadyPayloadSchema,
    FileDeletedPayload: schemas.FileDeletedPayloadSchema,
    StorageObjectCreatedPayload: schemas.StorageObjectCreatedPayloadSchema,
    EraseFilesUserInput: schemas.EraseFilesUserInputSchema,
    EraseFilesUserResult: schemas.EraseFilesUserResultSchema,
    RestoreFilesUserInput: schemas.RestoreFilesUserInputSchema,
    RestoreFilesUserResult: schemas.RestoreFilesUserResultSchema,
    StoreDocumentInput: schemas.StoreDocumentInputSchema,
  },
  routes: {
    createUploadIntent: http.CreateUploadIntentRoute,
    completeUpload: http.CompleteUploadRoute,
    getFile: http.GetFileRoute,
    getDownloadLink: http.GetDownloadLinkRoute,
    deleteFile: http.DeleteFileRoute,
  },
  rpcs: {
    ...FilesTenantMoveRpcs,
    ...FilesScheduledJobRpcs,
    ...FilesFeatureFlagRpcs,
    ...FilesTenantDirectoryRpcs,
    tenantDirectoryDescribe: FilesTenantDirectoryDescribeRpc,
    eraseUserData: internal.EraseFilesUserDataRpc,
    restoreUserData: internal.RestoreFilesUserDataRpc,
    storeDocument: internal.StoreDocumentRpc,
  },
  events: { fileReady: FileReadyEvent, fileDeleted: FileDeletedEvent },
  commands: { storageObjectCreated: StorageObjectCreatedCommand },
  topics: { events: FilesEventsTopic },
  queues: { storage: FilesStorageQueue },
  sends: [RecordUsageCommand],
  errors: { FilesErrorCode: filesErrorCatalog },
});
