import type { IdGenerator, RandomSource } from '@platform/kernel';
import { MediaError } from './errors/media-error.ts';
import { IngestProtocol } from './ingest-protocol.enum.ts';
import { LiveChannelState } from './live-channel-state.enum.ts';
import { LiveIngest } from './live-ingest.ts';
import type { LiveChannel } from './media-types.ts';

/**
 * `LiveIngest` of local runs and tests. Channels get ingest URLs on a host of the emulator and random stream keys;
 * `setState` stands in for the encoder starting and stopping.
 */
export class InMemoryLiveIngest extends LiveIngest {
  static readonly MAX_NAME = 100;
  private static readonly KEY_BYTES = 24;
  private readonly channels = new Map<string, LiveChannel>();

  /**
   * @param ids Gives the channel ids.
   * @param random Gives the stream keys.
   * @param host Host the encoders push to, such as `ingest.localhost`.
   */
  constructor(
    private readonly ids: IdGenerator,
    private readonly random: RandomSource,
    private readonly host: string,
  ) {
    super();
  }

  /**
   * Creates an idle channel with an RTMP or SRT URL on the host.
   * @param name Name shown to the operator, 1 to 100 characters.
   * @param protocol How the encoder pushes.
   * @returns The channel.
   * @throws MediaError `INVALID_MEDIA` for a bad name.
   */
  async create(name: string, protocol: IngestProtocol): Promise<LiveChannel> {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > InMemoryLiveIngest.MAX_NAME) {
      throw MediaError.invalidMedia(
        `a channel name has 1 to ${InMemoryLiveIngest.MAX_NAME} characters`,
      );
    }
    const id = this.ids.next().toString();
    const channel: LiveChannel = {
      id,
      name: trimmed,
      protocol,
      ingestUrl:
        protocol === IngestProtocol.Rtmp
          ? `rtmp://${this.host}:1935/live`
          : `srt://${this.host}:9000?streamid=${id}`,
      streamKey: this.streamKey(),
      state: LiveChannelState.Idle,
      playbackPrefix: `/live/${id}/`,
    };
    this.channels.set(id, channel);
    return channel;
  }

  /**
   * Reads a channel created here.
   * @param channelId Id the create returned.
   * @returns The channel, or null when it does not exist.
   */
  async find(channelId: string): Promise<LiveChannel | null> {
    return this.channels.get(channelId) ?? null;
  }

  /**
   * Gives a channel a new random stream key.
   * @param channelId The channel.
   * @returns The channel with its new key.
   * @throws MediaError `UNKNOWN_CHANNEL`.
   */
  async rotateKey(channelId: string): Promise<LiveChannel> {
    return this.update(channelId, { streamKey: this.streamKey() });
  }

  /**
   * Forgets a channel; deleting a missing one does nothing.
   * @param channelId The channel.
   */
  async delete(channelId: string): Promise<void> {
    this.channels.delete(channelId);
  }

  /**
   * Puts a channel on or off air, as its encoder would.
   * @param channelId The channel.
   * @param state The new state.
   * @returns The channel.
   * @throws MediaError `UNKNOWN_CHANNEL`.
   */
  setState(channelId: string, state: LiveChannelState): LiveChannel {
    return this.update(channelId, { state });
  }

  private update(channelId: string, change: Partial<LiveChannel>): LiveChannel {
    const channel = this.channels.get(channelId);
    if (channel === undefined) {
      throw MediaError.unknownChannel(channelId);
    }
    const updated = { ...channel, ...change };
    this.channels.set(channelId, updated);
    return updated;
  }

  private streamKey(): string {
    return Buffer.from(
      this.random.bytes(InMemoryLiveIngest.KEY_BYTES),
    ).toString('base64url');
  }
}
