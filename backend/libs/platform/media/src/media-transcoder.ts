import type { TranscodeJob, TranscodeRequest } from './media-types.ts';

/**
 * Port to the service that turns an uploaded video into CMAF segments (AWS Elemental MediaConvert in AWS). The job
 * writes every rendition and the audio under the output prefix, in the layout of `StreamingManifests`.
 */
export abstract class MediaTranscoder {
  /**
   * Queues a transcoding job.
   * @param request The video, where its output goes, the ladder and whether it is encrypted.
   * @returns The queued job.
   * @throws MediaError `INVALID_MEDIA`, `PROVIDER_UNAVAILABLE`.
   */
  abstract submit(request: TranscodeRequest): Promise<TranscodeJob>;

  /**
   * Reads how far a job got.
   * @param jobId Id the submit returned.
   * @returns The job, or null when the provider does not know it.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  abstract find(jobId: string): Promise<TranscodeJob | null>;
}
