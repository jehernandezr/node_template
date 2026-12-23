import type { IdGenerator } from '@platform/kernel';
import { MediaError } from './errors/media-error.ts';
import { MediaTranscoder } from './media-transcoder.ts';
import type { TranscodeJob, TranscodeRequest } from './media-types.ts';
import { TranscodeStatus } from './transcode-status.enum.ts';

/**
 * `MediaTranscoder` of local runs and tests: a job stays queued until `advance`, `complete` or `fail` moves it, the
 * way the provider's status events would.
 */
export class ScriptedMediaTranscoder extends MediaTranscoder {
  static readonly MAX_SEGMENT_SECONDS = 10;
  private readonly jobs = new Map<string, TranscodeJob>();

  /**
   * @param ids Gives the job ids.
   */
  constructor(private readonly ids: IdGenerator) {
    super();
  }

  /**
   * Checks the request as the provider would and queues it.
   * @param request The video, where its output goes, the ladder and whether it is encrypted.
   * @returns The queued job.
   * @throws MediaError `INVALID_MEDIA` without renditions, input or output, or with segments out of 1 to 10 s.
   */
  async submit(request: TranscodeRequest): Promise<TranscodeJob> {
    if (
      request.renditions.length === 0 ||
      request.inputKey.length === 0 ||
      request.outputPrefix.length === 0 ||
      request.segmentSeconds < 1 ||
      request.segmentSeconds > ScriptedMediaTranscoder.MAX_SEGMENT_SECONDS
    ) {
      throw MediaError.invalidMedia(
        `a job has an input, an output, renditions and segments of 1 to ${ScriptedMediaTranscoder.MAX_SEGMENT_SECONDS} s`,
      );
    }
    const job: TranscodeJob = {
      id: this.ids.next().toString(),
      assetId: request.assetId,
      status: TranscodeStatus.Queued,
      progress: 0,
      outputPrefix: request.outputPrefix,
      error: null,
    };
    this.jobs.set(job.id, job);
    return job;
  }

  /**
   * Reads a job submitted here.
   * @param jobId Id the submit returned.
   * @returns The job, or null when it was not submitted here.
   */
  async find(jobId: string): Promise<TranscodeJob | null> {
    return this.jobs.get(jobId) ?? null;
  }

  /**
   * Marks a job running at some progress.
   * @param jobId The job.
   * @param progress From 0 to 99.
   * @returns The job.
   * @throws MediaError `UNKNOWN_JOB`.
   */
  advance(jobId: string, progress: number): TranscodeJob {
    return this.move(jobId, {
      status: TranscodeStatus.Running,
      progress: Math.min(99, Math.max(0, progress)),
    });
  }

  /**
   * Marks a job finished, its segments written.
   * @param jobId The job.
   * @returns The job.
   * @throws MediaError `UNKNOWN_JOB`.
   */
  complete(jobId: string): TranscodeJob {
    return this.move(jobId, {
      status: TranscodeStatus.Completed,
      progress: 100,
    });
  }

  /**
   * Marks a job failed.
   * @param jobId The job.
   * @param error What the provider said.
   * @returns The job.
   * @throws MediaError `UNKNOWN_JOB`.
   */
  fail(jobId: string, error: string): TranscodeJob {
    return this.move(jobId, { status: TranscodeStatus.Failed, error });
  }

  private move(jobId: string, change: Partial<TranscodeJob>): TranscodeJob {
    const job = this.jobs.get(jobId);
    if (job === undefined) {
      throw MediaError.unknownJob(jobId);
    }
    const moved = { ...job, ...change };
    this.jobs.set(jobId, moved);
    return moved;
  }
}
