import type { IngestProtocol } from './ingest-protocol.enum.ts';
import type { LiveChannel } from './media-types.ts';

/**
 * Port to the live ingest (AWS Elemental MediaLive with MediaPackage, or IVS): a channel takes an encoder's RTMP or SRT
 * push, transcodes it to the ladder and publishes HLS and DASH under its playback prefix.
 */
export abstract class LiveIngest {
  /**
   * Creates a channel waiting for its encoder.
   * @param name Name shown to the operator.
   * @param protocol How the encoder pushes.
   * @returns The channel, with the ingest URL and the stream key the encoder is configured with.
   * @throws MediaError `INVALID_MEDIA`, `PROVIDER_UNAVAILABLE`.
   */
  abstract create(name: string, protocol: IngestProtocol): Promise<LiveChannel>;

  /**
   * Reads a channel and whether it is on air.
   * @param channelId Id the create returned.
   * @returns The channel, or null when it does not exist.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  abstract find(channelId: string): Promise<LiveChannel | null>;

  /**
   * Gives a channel a new stream key, so a leaked one stops working.
   * @param channelId The channel.
   * @returns The channel with its new key.
   * @throws MediaError `UNKNOWN_CHANNEL`, `PROVIDER_UNAVAILABLE`.
   */
  abstract rotateKey(channelId: string): Promise<LiveChannel>;

  /**
   * Deletes a channel and its ingest endpoint.
   * @param channelId The channel.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  abstract delete(channelId: string): Promise<void>;
}
