/** Files' periodic jobs. */
export enum FilesJob {
  /** Deletes the upload intents nobody completed a day after their link expired, with any bytes they got. */
  ExpireAbandonedUploads = 'files.expire-abandoned-uploads',
  /** Anonymizes the uploaders erased more than `FILES_ERASURE_GRACE_DAYS` ago and takes their mark away. */
  PurgeErasedUploaders = 'files.purge-erased-uploaders',
  /** Reports to billing the `storage_gb` each tenant's ready files take. */
  ReportStorageUsage = 'files.report-storage-usage',
  /** Deletes the files whose retention ended, with a `FileDeleted` each. */
  DeleteRetainedFiles = 'files.delete-retained-files',
  /** Settles the files waiting for their malware scan once the scanner has a verdict. */
  ResolveMalwareScans = 'files.resolve-malware-scans',
}
