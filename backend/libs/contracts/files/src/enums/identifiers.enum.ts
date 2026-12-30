/** Error codes of the files service. */
export enum FilesErrorCode {
  FileNotFound = 'FILES.FILE.NOT_FOUND',
  FileNotReady = 'FILES.FILE.NOT_READY',
  UploadMissing = 'FILES.UPLOAD.MISSING',
  UploadMismatch = 'FILES.UPLOAD.MISMATCH',
  UploadMalware = 'FILES.UPLOAD.MALWARE',
  FileLocked = 'FILES.FILE.LOCKED',
}

/** Identifiers of the public routes of files. */
export enum FilesRoute {
  CreateUploadIntent = 'files.upload-intent.create',
  CompleteUpload = 'files.file.complete',
  GetFile = 'files.file.get',
  GetDownloadLink = 'files.file.download-link',
  DeleteFile = 'files.file.delete',
}

/** Identifiers of the internal RPCs of files. */
export enum FilesRpc {
  TenantMoveSync = 'files.tenant-move.sync.v1',
  TenantMoveFinalize = 'files.tenant-move.finalize.v1',
  TenantMoveAbort = 'files.tenant-move.abort.v1',
  TenantMovePoint = 'files.tenant-move.point.v1',
  TenantMoveUnpoint = 'files.tenant-move.unpoint.v1',
  TenantMoveReopen = 'files.tenant-move.reopen.v1',
  TenantMoveCleanup = 'files.tenant-move.cleanup.v1',
  TenantMoveErase = 'files.tenant-move.erase.v1',
  TenantDirectoryPlace = 'files.tenant-directory.place.v1',
  TenantDirectoryRemove = 'files.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'files.tenant-directory.describe.v1',
  ScheduledJobsList = 'files.jobs.list.v1',
  ScheduledJobRuns = 'files.jobs.runs.v1',
  ScheduledJobRun = 'files.jobs.run.v1',
  LongJobsList = 'files.jobs.long-list.v1',
  LongJobCancel = 'files.jobs.long-cancel.v1',
  FeatureFlagsList = 'files.flags.list.v1',
  FeatureFlagPut = 'files.flags.put.v1',
  FeatureFlagRemove = 'files.flags.remove.v1',
  EraseUserData = 'files.user-data.erase.v1',
  RestoreUserData = 'files.user-data.restore.v1',
  StoreDocument = 'files.documents.store.v1',
}

/** CloudEvents types of the events files publishes. */
export enum FilesEvent {
  FileReady = 'files.file.ready.v1',
  FileDeleted = 'files.file.deleted.v1',
}

/** CloudEvents types of the commands files consumes. */
export enum FilesCommand {
  StorageObjectCreated = 'files.storage.object-created.v1',
}

/** Queues files consumes. */
export enum FilesQueue {
  Storage = 'files-storage',
}

/** Topics where files publishes its events. */
export enum FilesTopic {
  Events = 'files-events',
}
