import { FailureKind, PlatformError } from '@platform/kernel';
import { MediaErrorCode } from './media-error-code.enum.ts';

/** Error of `@platform/media`. Only an unavailable provider is worth retrying. */
export class MediaError extends PlatformError {
  override readonly code: MediaErrorCode;

  private constructor(
    code: MediaErrorCode,
    message: string,
    failureKind: FailureKind = FailureKind.Permanent,
  ) {
    super(message, {
      failureKind,
      retryable: failureKind !== FailureKind.Permanent,
    });
    this.code = code;
  }

  /**
   * The request breaks a limit of the pipeline.
   * @param reason Which limit.
   * @returns A permanent error.
   */
  static invalidMedia(reason: string): MediaError {
    return new MediaError(
      MediaErrorCode.InvalidMedia,
      `invalid media: ${reason}`,
    );
  }

  /**
   * The transcoding, live or key provider timed out, limited the rate or failed on its side.
   * @param reason Status or failure.
   * @returns A transient error.
   */
  static providerUnavailable(reason: string): MediaError {
    return new MediaError(
      MediaErrorCode.ProviderUnavailable,
      `media provider unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }

  /**
   * No transcoding job exists with the id.
   * @param jobId The id asked for.
   * @returns A permanent error.
   */
  static unknownJob(jobId: string): MediaError {
    return new MediaError(
      MediaErrorCode.UnknownJob,
      `unknown transcoding job ${jobId}`,
    );
  }

  /**
   * No live channel exists with the id.
   * @param channelId The id asked for.
   * @returns A permanent error.
   */
  static unknownChannel(channelId: string): MediaError {
    return new MediaError(
      MediaErrorCode.UnknownChannel,
      `unknown live channel ${channelId}`,
    );
  }
}
