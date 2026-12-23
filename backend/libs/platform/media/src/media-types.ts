import type { IngestProtocol } from './ingest-protocol.enum.ts';
import type { LiveChannelState } from './live-channel-state.enum.ts';
import type { TranscodeStatus } from './transcode-status.enum.ts';

/** What the uploaded or ingested video is. */
export interface VideoSource {
  readonly width: number;
  readonly height: number;
  readonly frameRate: number;
}

/** One quality of the adaptive ladder: its folder name, picture, bitrates in bits per second and RFC 6381 codecs. */
export interface Rendition {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly frameRate: number;
  readonly videoBitrate: number;
  readonly audioBitrate: number;
  readonly videoCodec: string;
  readonly audioCodec: string;
}

/** A video to turn into CMAF segments for every rendition, under `outputPrefix`, encrypted when `contentId` is set. */
export interface TranscodeRequest {
  readonly assetId: string;
  readonly inputKey: string;
  readonly outputPrefix: string;
  readonly renditions: readonly Rendition[];
  readonly segmentSeconds: number;
  readonly contentId: string | null;
}

/** A transcoding job and how far it got, from 0 to 100. */
export interface TranscodeJob {
  readonly id: string;
  readonly assetId: string;
  readonly status: TranscodeStatus;
  readonly progress: number;
  readonly outputPrefix: string;
  readonly error: string | null;
}

/** A content key of the DRM key exchange: the key id players see, the AES-128 key and its IV, all in hex. */
export interface ContentKey {
  readonly contentId: string;
  readonly keyId: string;
  readonly key: string;
  readonly iv: string;
}

/** What lets a viewer play the files under a prefix until a moment: cookies to set on the media domain. */
export interface PlaybackGrant {
  readonly resourcePrefix: string;
  readonly expiresAt: Date;
  readonly cookies: Readonly<Record<string, string>>;
}

/** A live channel: where its encoder pushes, with which secret key, and where viewers play it. */
export interface LiveChannel {
  readonly id: string;
  readonly name: string;
  readonly protocol: IngestProtocol;
  readonly ingestUrl: string;
  readonly streamKey: string;
  readonly state: LiveChannelState;
  readonly playbackPrefix: string;
}

/** How the segments of a playlist are encrypted, when they are. */
export interface HlsKey {
  readonly method: 'AES-128' | 'SAMPLE-AES';
  readonly uri: string;
  readonly keyFormat: string | null;
}
