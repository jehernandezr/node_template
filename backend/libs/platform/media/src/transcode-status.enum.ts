/** Where a transcoding job stands. */
export enum TranscodeStatus {
  Queued = 'queued',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
}
