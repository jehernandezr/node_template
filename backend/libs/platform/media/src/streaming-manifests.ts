import { MediaError } from './errors/media-error.ts';
import type { HlsKey, Rendition } from './media-types.ts';

/**
 * Writes the HLS and DASH manifests of a CMAF video. Both point at the same files, so a video is stored once: each
 * rendition in its own folder with `init.mp4`, `segment-<n>.m4s` (from 1) and `playlist.m3u8`, and the audio in
 * `audio/`. The manifests are relative to the folder of the video.
 */
export class StreamingManifests {
  static readonly AUDIO_FOLDER = 'audio';
  static readonly INIT = 'init.mp4';
  static readonly PLAYLIST = 'playlist.m3u8';

  /**
   * Writes the HLS multivariant playlist, which lists every rendition for the player to switch between.
   * @param renditions The ladder, best first.
   * @returns The `master.m3u8` text.
   * @throws MediaError `INVALID_MEDIA` without renditions or with a repeated name.
   */
  static hlsMultivariant(renditions: readonly Rendition[]): string {
    StreamingManifests.check(renditions);
    const audio = renditions[0]?.audioBitrate ?? 0;
    const lines = [
      '#EXTM3U',
      '#EXT-X-VERSION:7',
      '#EXT-X-INDEPENDENT-SEGMENTS',
      `#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="default",DEFAULT=YES,AUTOSELECT=YES,URI="${StreamingManifests.AUDIO_FOLDER}/${StreamingManifests.PLAYLIST}"`,
    ];
    for (const rendition of renditions) {
      lines.push(
        `#EXT-X-STREAM-INF:BANDWIDTH=${rendition.videoBitrate + audio},RESOLUTION=${rendition.width}x${rendition.height},CODECS="${rendition.videoCodec},${rendition.audioCodec}",FRAME-RATE=${rendition.frameRate.toFixed(3)},AUDIO="audio"`,
        `${rendition.name}/${StreamingManifests.PLAYLIST}`,
      );
    }
    return `${lines.join('\n')}\n`;
  }

  /**
   * Writes the HLS media playlist of one rendition or of the audio, for a finished video.
   * @param segmentSeconds The duration of each segment, in order; the last one may be shorter.
   * @param key How the segments are encrypted, or null when they are clear.
   * @returns The `playlist.m3u8` text of the folder.
   * @throws MediaError `INVALID_MEDIA` without segments or with a duration that is not positive.
   */
  static hlsMedia(
    segmentSeconds: readonly number[],
    key: HlsKey | null,
  ): string {
    if (
      segmentSeconds.length === 0 ||
      segmentSeconds.some((seconds) => !(seconds > 0))
    ) {
      throw MediaError.invalidMedia('a playlist has segments longer than 0 s');
    }
    const lines = [
      '#EXTM3U',
      '#EXT-X-VERSION:7',
      `#EXT-X-TARGETDURATION:${Math.ceil(Math.max(...segmentSeconds))}`,
      '#EXT-X-MEDIA-SEQUENCE:1',
      '#EXT-X-PLAYLIST-TYPE:VOD',
      '#EXT-X-INDEPENDENT-SEGMENTS',
    ];
    if (key !== null) {
      const format =
        key.keyFormat === null ? '' : `,KEYFORMAT="${key.keyFormat}"`;
      lines.push(`#EXT-X-KEY:METHOD=${key.method},URI="${key.uri}"${format}`);
    }
    lines.push(`#EXT-X-MAP:URI="${StreamingManifests.INIT}"`);
    segmentSeconds.forEach((seconds, index) => {
      lines.push(
        `#EXTINF:${seconds.toFixed(3)},`,
        StreamingManifests.segment(index + 1),
      );
    });
    lines.push('#EXT-X-ENDLIST');
    return `${lines.join('\n')}\n`;
  }

  /**
   * Writes the DASH manifest of a finished video, with fixed-length segments addressed by number.
   * @param renditions The ladder, best first.
   * @param durationSeconds Length of the video.
   * @param segmentSeconds Length of each segment.
   * @param keyId Key id of the CENC encryption in hex, or null when the video is clear.
   * @returns The `manifest.mpd` text.
   * @throws MediaError `INVALID_MEDIA` for a bad ladder, duration or key id.
   */
  static dash(
    renditions: readonly Rendition[],
    durationSeconds: number,
    segmentSeconds: number,
    keyId: string | null,
  ): string {
    StreamingManifests.check(renditions);
    if (!(durationSeconds > 0) || !(segmentSeconds > 0)) {
      throw MediaError.invalidMedia(
        'the duration and the segments are longer than 0 s',
      );
    }
    if (keyId !== null && !/^[0-9a-f]{32}$/.test(keyId)) {
      throw MediaError.invalidMedia('the key id is 32 lowercase hex digits');
    }
    const protection =
      keyId === null
        ? ''
        : `\n      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cenc" cenc:default_KID="${StreamingManifests.uuidOf(keyId)}"/>`;
    const template = (id: string): string =>
      `<SegmentTemplate timescale="1000" duration="${Math.round(segmentSeconds * 1000)}" startNumber="1" initialization="${id}/${StreamingManifests.INIT}" media="${id}/segment-$Number$.m4s"/>`;
    const audio = renditions[0];
    const video = renditions
      .map(
        (rendition) =>
          `\n      <Representation id="${rendition.name}" bandwidth="${rendition.videoBitrate}" width="${rendition.width}" height="${rendition.height}" frameRate="${rendition.frameRate}" codecs="${rendition.videoCodec}">\n        ${template(rendition.name)}\n      </Representation>`,
      )
      .join('');
    return `<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:cenc="urn:mpeg:cenc:2013" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static" mediaPresentationDuration="${StreamingManifests.durationOf(durationSeconds)}" minBufferTime="PT2S">
  <Period id="1" start="PT0S">
    <AdaptationSet id="1" contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">${protection}${video}
    </AdaptationSet>
    <AdaptationSet id="2" contentType="audio" mimeType="audio/mp4" lang="und" segmentAlignment="true" startWithSAP="1">${protection}
      <Representation id="${StreamingManifests.AUDIO_FOLDER}" bandwidth="${audio?.audioBitrate ?? 0}" audioSamplingRate="48000" codecs="${audio?.audioCodec ?? ''}">
        ${template(StreamingManifests.AUDIO_FOLDER)}
      </Representation>
    </AdaptationSet>
  </Period>
</MPD>
`;
  }

  /**
   * Names a segment file.
   * @param number Position of the segment, from 1.
   * @returns `segment-<number>.m4s`.
   */
  static segment(number: number): string {
    return `segment-${number}.m4s`;
  }

  private static check(renditions: readonly Rendition[]): void {
    const names = renditions.map((rendition) => rendition.name);
    if (
      names.length === 0 ||
      new Set(names).size !== names.length ||
      names.includes(StreamingManifests.AUDIO_FOLDER)
    ) {
      throw MediaError.invalidMedia(
        'the ladder has renditions with distinct names other than audio',
      );
    }
  }

  private static durationOf(seconds: number): string {
    return `PT${Number(seconds.toFixed(3))}S`;
  }

  private static uuidOf(hex: string): string {
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
}
