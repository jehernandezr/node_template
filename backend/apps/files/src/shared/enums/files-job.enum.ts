/** Files' periodic jobs. */
export enum FilesJob {
  /** Deletes the upload intents nobody completed a day after their link expired, with any bytes they got. */
  ExpireAbandonedUploads = 'files.expire-abandoned-uploads',
}
