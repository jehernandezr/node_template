import {
  BadRequestException,
  CreateJobCommand,
  GetJobCommand,
  NotFoundException,
  UnprocessableEntityException,
  type Job,
  type MediaConvertClient,
  type Output,
} from '@aws-sdk/client-mediaconvert';
import {
  ContentKeys,
  MediaError,
  MediaTranscoder,
  TranscodeStatus,
  type Rendition,
  type TranscodeJob,
  type TranscodeRequest,
} from '@platform/media';

/** Where MediaConvert reads and writes and how it signs the key URL of an encrypted video. */
export interface MediaConvertTranscoderOptions {
  /** Bucket of the uploads and the renditions. */
  readonly bucket: string;
  /** Role MediaConvert assumes to read and write the bucket. */
  readonly roleArn: string;
  /** Queue of the jobs, or null for the account's default queue. */
  readonly queueArn: string | null;
  /** Base URL of the key server; the key of a title is at `<base>/<contentId>`. */
  readonly keyServerUrl: string;
}

/**
 * `MediaTranscoder` on AWS Elemental MediaConvert: one CMAF output group writes every rendition, the audio and the HLS
 * and DASH manifests (`master.m3u8` and `master.mpd`) under the output prefix. A title with a content id is encrypted
 * with SAMPLE-AES (`cbcs`) under its key from `ContentKeys`, which players fetch from the key server.
 */
export class MediaConvertTranscoder extends MediaTranscoder {
  static readonly MANIFEST_NAME = 'master';
  static readonly FRAGMENT_SECONDS = 2;
  static readonly QVBR_QUALITY = 7;
  static readonly AUDIO_SAMPLE_RATE = 48_000;
  private static readonly STATUS: Readonly<Record<string, TranscodeStatus>> = {
    SUBMITTED: TranscodeStatus.Queued,
    PROGRESSING: TranscodeStatus.Running,
    COMPLETE: TranscodeStatus.Completed,
    CANCELED: TranscodeStatus.Failed,
    ERROR: TranscodeStatus.Failed,
  };

  /**
   * @param client MediaConvert client with the account's endpoint; whoever creates it closes it.
   * @param keys Content keys of the encrypted titles.
   * @param options Bucket, role, queue and key server.
   */
  constructor(
    private readonly client: MediaConvertClient,
    private readonly keys: ContentKeys,
    private readonly options: MediaConvertTranscoderOptions,
  ) {
    super();
  }

  /**
   * Queues a MediaConvert job with `CreateJob`, with the asset id and the output prefix as its metadata.
   * @param request The video, where its output goes, the ladder and the content id when it is encrypted.
   * @returns The queued job.
   * @throws MediaError `INVALID_MEDIA` for a request without renditions, with a codec other than H.264 or that
   *   MediaConvert rejects; `PROVIDER_UNAVAILABLE` when it fails or limits the rate.
   */
  async submit(request: TranscodeRequest): Promise<TranscodeJob> {
    MediaConvertTranscoder.check(request);
    const encryption =
      request.contentId === null
        ? {}
        : { Encryption: await this.encryptionOf(request.contentId) };
    const output = await this.call(() =>
      this.client.send(
        new CreateJobCommand({
          Role: this.options.roleArn,
          ...(this.options.queueArn === null
            ? {}
            : { Queue: this.options.queueArn }),
          UserMetadata: {
            assetId: request.assetId,
            outputPrefix: request.outputPrefix,
          },
          StatusUpdateInterval: 'SECONDS_60',
          Settings: {
            Inputs: [
              {
                FileInput: this.s3(request.inputKey),
                TimecodeSource: 'ZEROBASED',
                VideoSelector: {},
                AudioSelectors: {
                  'Audio Selector 1': { DefaultSelection: 'DEFAULT' },
                },
              },
            ],
            OutputGroups: [
              {
                Name: 'CMAF',
                OutputGroupSettings: {
                  Type: 'CMAF_GROUP_SETTINGS',
                  CmafGroupSettings: {
                    Destination: this.s3(
                      `${request.outputPrefix}/${MediaConvertTranscoder.MANIFEST_NAME}`,
                    ),
                    SegmentLength: request.segmentSeconds,
                    FragmentLength: MediaConvertTranscoder.FRAGMENT_SECONDS,
                    SegmentControl: 'SEGMENTED_FILES',
                    WriteHlsManifest: 'ENABLED',
                    WriteDashManifest: 'ENABLED',
                    ManifestDurationFormat: 'INTEGER',
                    ...encryption,
                  },
                },
                Outputs: [
                  ...request.renditions.map((rendition) =>
                    MediaConvertTranscoder.videoOf(
                      rendition,
                      request.segmentSeconds,
                    ),
                  ),
                  MediaConvertTranscoder.audioOf(request.renditions),
                ],
              },
            ],
          },
        }),
      ),
    );
    return MediaConvertTranscoder.jobOf(output.Job, request.assetId);
  }

  /**
   * Reads a job with `GetJob`; a canceled job counts as failed.
   * @param jobId Id the submit returned.
   * @returns The job, or null when MediaConvert does not know it.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  async find(jobId: string): Promise<TranscodeJob | null> {
    try {
      const output = await this.call(() =>
        this.client.send(new GetJobCommand({ Id: jobId })),
      );
      return MediaConvertTranscoder.jobOf(output.Job, null);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return null;
      }
      throw error;
    }
  }

  private async encryptionOf(contentId: string) {
    const key = await this.keys.keyFor(contentId);
    return {
      EncryptionMethod: 'SAMPLE_AES' as const,
      Type: 'STATIC_KEY' as const,
      InitializationVectorInManifest: 'INCLUDE' as const,
      ConstantInitializationVector: key.iv,
      StaticKeyProvider: {
        StaticKeyValue: key.key,
        Url: `${this.options.keyServerUrl}/${encodeURIComponent(contentId)}`,
        KeyFormat: 'identity',
        KeyFormatVersions: '1',
      },
    };
  }

  private async call<T>(send: () => Promise<T>): Promise<T> {
    try {
      return await send();
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (
        error instanceof BadRequestException ||
        error instanceof UnprocessableEntityException
      ) {
        throw MediaError.invalidMedia(error.message);
      }
      throw MediaError.providerUnavailable(
        error instanceof Error ? error.name : String(error),
      );
    }
  }

  private s3(key: string): string {
    return `s3://${this.options.bucket}/${key}`;
  }

  private static check(request: TranscodeRequest): void {
    const codecs = request.renditions.every((rendition) =>
      rendition.videoCodec.startsWith('avc1'),
    );
    if (
      request.renditions.length === 0 ||
      request.inputKey === '' ||
      request.outputPrefix === '' ||
      !codecs
    ) {
      throw MediaError.invalidMedia(
        'a job has an input, an output and H.264 renditions',
      );
    }
  }

  private static videoOf(rendition: Rendition, segmentSeconds: number): Output {
    return {
      NameModifier: `_${rendition.name}`,
      ContainerSettings: { Container: 'CMFC' },
      VideoDescription: {
        Width: rendition.width,
        Height: rendition.height,
        CodecSettings: {
          Codec: 'H_264',
          H264Settings: {
            RateControlMode: 'QVBR',
            MaxBitrate: rendition.videoBitrate,
            QvbrSettings: {
              QvbrQualityLevel: MediaConvertTranscoder.QVBR_QUALITY,
            },
            FramerateControl: 'SPECIFIED',
            FramerateNumerator: Math.round(rendition.frameRate * 1000),
            FramerateDenominator: 1000,
            GopSize: segmentSeconds,
            GopSizeUnits: 'SECONDS',
            SceneChangeDetect: 'TRANSITION_DETECTION',
          },
        },
      },
    };
  }

  private static audioOf(renditions: readonly Rendition[]): Output {
    return {
      NameModifier: '_audio',
      ContainerSettings: { Container: 'CMFC' },
      AudioDescriptions: [
        {
          CodecSettings: {
            Codec: 'AAC',
            AacSettings: {
              Bitrate: renditions[0]?.audioBitrate ?? 128_000,
              CodingMode: 'CODING_MODE_2_0',
              SampleRate: MediaConvertTranscoder.AUDIO_SAMPLE_RATE,
            },
          },
        },
      ],
    };
  }

  private static jobOf(
    job: Job | undefined,
    assetId: string | null,
  ): TranscodeJob {
    if (job?.Id === undefined) {
      throw MediaError.providerUnavailable('MediaConvert returned no job');
    }
    const status =
      MediaConvertTranscoder.STATUS[job.Status ?? 'SUBMITTED'] ??
      TranscodeStatus.Queued;
    return {
      id: job.Id,
      assetId: assetId ?? job.UserMetadata?.['assetId'] ?? '',
      status,
      progress:
        status === TranscodeStatus.Completed
          ? 100
          : (job.JobPercentComplete ?? 0),
      outputPrefix: job.UserMetadata?.['outputPrefix'] ?? '',
      error:
        status === TranscodeStatus.Failed
          ? (job.ErrorMessage ?? job.Status ?? 'failed')
          : null,
    };
  }
}
