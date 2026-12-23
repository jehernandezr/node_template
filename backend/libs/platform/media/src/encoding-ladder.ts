import { MediaError } from './errors/media-error.ts';
import type { Rendition, VideoSource } from './media-types.ts';

interface Rung {
  readonly height: number;
  readonly videoBitrate: number;
  readonly videoCodec: string;
}

/**
 * Builds the adaptive bitrate ladder of a video: H.264 and AAC renditions from 1080p down to 360p, the usual set for
 * phones and TVs, never above the source, so a 720p upload is not upscaled. Widths keep the source's aspect ratio.
 */
export class EncodingLadder {
  static readonly AUDIO_BITRATE = 128_000;
  static readonly AUDIO_CODEC = 'mp4a.40.2';
  static readonly MAX_SIDE = 7680;
  private static readonly RUNGS: readonly Rung[] = [
    { height: 1080, videoBitrate: 6_000_000, videoCodec: 'avc1.640028' },
    { height: 720, videoBitrate: 3_000_000, videoCodec: 'avc1.64001f' },
    { height: 540, videoBitrate: 2_000_000, videoCodec: 'avc1.64001f' },
    { height: 360, videoBitrate: 800_000, videoCodec: 'avc1.64001e' },
  ];

  /**
   * Gives the renditions of a source, best first.
   * @param source Picture size and frame rate of the video.
   * @returns The rungs at or below the source height; a source under 360p gets one rendition of its own size.
   * @throws MediaError `INVALID_MEDIA` for a size or frame rate out of range.
   */
  static for(source: VideoSource): readonly Rendition[] {
    if (
      !Number.isInteger(source.width) ||
      !Number.isInteger(source.height) ||
      source.width < 2 ||
      source.height < 2 ||
      Math.max(source.width, source.height) > EncodingLadder.MAX_SIDE ||
      !(source.frameRate > 0 && source.frameRate <= 120)
    ) {
      throw MediaError.invalidMedia(
        `the source is 2 to ${EncodingLadder.MAX_SIDE} pixels a side at up to 120 fps`,
      );
    }
    const frameRate = Math.min(source.frameRate, 60);
    const rungs = EncodingLadder.RUNGS.filter(
      (rung) => rung.height <= source.height,
    );
    const lowest = EncodingLadder.RUNGS[EncodingLadder.RUNGS.length - 1];
    if (rungs.length === 0 && lowest !== undefined) {
      const height = Math.max(2, Math.floor(source.height / 2) * 2);
      return [
        EncodingLadder.renditionOf(
          {
            height,
            videoBitrate: Math.round(
              (lowest.videoBitrate * height) / lowest.height,
            ),
            videoCodec: lowest.videoCodec,
          },
          source,
          frameRate,
        ),
      ];
    }
    return rungs.map((rung) =>
      EncodingLadder.renditionOf(rung, source, frameRate),
    );
  }

  private static renditionOf(
    rung: Rung,
    source: VideoSource,
    frameRate: number,
  ): Rendition {
    return {
      name: `${rung.height}p`,
      width: EncodingLadder.even((source.width * rung.height) / source.height),
      height: rung.height,
      frameRate,
      videoBitrate: rung.videoBitrate,
      audioBitrate: EncodingLadder.AUDIO_BITRATE,
      videoCodec: rung.videoCodec,
      audioCodec: EncodingLadder.AUDIO_CODEC,
    };
  }

  private static even(value: number): number {
    return Math.max(2, Math.round(value / 2) * 2);
  }
}
