import {
  ChannelNotBroadcasting,
  CreateChannelCommand,
  CreateStreamKeyCommand,
  DeleteChannelCommand,
  DeleteStreamKeyCommand,
  GetChannelCommand,
  GetStreamCommand,
  GetStreamKeyCommand,
  ListStreamKeysCommand,
  ResourceNotFoundException,
  StopStreamCommand,
  ValidationException,
  type Channel,
  type IvsClient,
} from '@aws-sdk/client-ivs';
import {
  IngestProtocol,
  LiveChannelState,
  LiveIngest,
  MediaError,
  type LiveChannel,
} from '@platform/media';

/**
 * `LiveIngest` on Amazon IVS: a standard low-latency channel that takes RTMPS or SRT, transcodes to its ladder and
 * publishes HLS at its playback URL. The channel id is its ARN; the stream key is read from IVS each time, never kept.
 */
export class IvsLiveIngest extends LiveIngest {
  static readonly RTMPS_PORT = 443;
  static readonly SRT_PORT = 9000;
  static readonly LIVE = 'LIVE';

  /**
   * @param client IVS client; whoever creates it closes it.
   */
  constructor(private readonly client: IvsClient) {
    super();
  }

  /**
   * Creates a standard low-latency channel with `CreateChannel`, tagged with the protocol its encoder pushes with.
   * @param name Name shown to the operator, 1 to 128 characters.
   * @param protocol RTMPS or SRT.
   * @returns The channel with its ingest URL and first stream key.
   * @throws MediaError `INVALID_MEDIA`, `PROVIDER_UNAVAILABLE`.
   */
  async create(name: string, protocol: IngestProtocol): Promise<LiveChannel> {
    if (name.trim() === '' || name.length > 128) {
      throw MediaError.invalidMedia('a channel name has 1 to 128 characters');
    }
    const output = await this.call(() =>
      this.client.send(
        new CreateChannelCommand({
          name,
          type: 'STANDARD',
          latencyMode: 'LOW',
          tags: { protocol },
        }),
      ),
    );
    return IvsLiveIngest.channelOf(
      output.channel,
      protocol,
      output.streamKey?.value ?? '',
      LiveChannelState.Idle,
    );
  }

  /**
   * Reads a channel, its current stream key and whether its stream is live.
   * @param channelId The channel ARN.
   * @returns The channel, or null when IVS does not know it.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  async find(channelId: string): Promise<LiveChannel | null> {
    const channel = await this.channel(channelId);
    if (channel === null) {
      return null;
    }
    return IvsLiveIngest.channelOf(
      channel,
      IvsLiveIngest.protocolOf(channel),
      await this.keyOf(channelId),
      await this.stateOf(channelId),
    );
  }

  /**
   * Deletes the channel's stream keys and creates a new one; an encoder on the old key is cut off.
   * @param channelId The channel ARN.
   * @returns The channel with its new key.
   * @throws MediaError `UNKNOWN_CHANNEL`, `PROVIDER_UNAVAILABLE`.
   */
  async rotateKey(channelId: string): Promise<LiveChannel> {
    const channel = await this.channel(channelId);
    if (channel === null) {
      throw MediaError.unknownChannel(channelId);
    }
    for (const arn of await this.keyArns(channelId)) {
      await this.call(() =>
        this.client.send(new DeleteStreamKeyCommand({ arn })),
      );
    }
    const created = await this.call(() =>
      this.client.send(new CreateStreamKeyCommand({ channelArn: channelId })),
    );
    return IvsLiveIngest.channelOf(
      channel,
      IvsLiveIngest.protocolOf(channel),
      created.streamKey?.value ?? '',
      await this.stateOf(channelId),
    );
  }

  /**
   * Stops the stream if it is live and deletes the channel with its keys; a missing channel is already deleted.
   * @param channelId The channel ARN.
   * @throws MediaError `PROVIDER_UNAVAILABLE`.
   */
  async delete(channelId: string): Promise<void> {
    try {
      await this.call(() =>
        this.client.send(new StopStreamCommand({ channelArn: channelId })),
      );
    } catch (error) {
      if (
        !(error instanceof ChannelNotBroadcasting) &&
        !(error instanceof ResourceNotFoundException)
      ) {
        throw error;
      }
    }
    try {
      await this.call(() =>
        this.client.send(new DeleteChannelCommand({ arn: channelId })),
      );
    } catch (error) {
      if (!(error instanceof ResourceNotFoundException)) {
        throw error;
      }
    }
  }

  private async channel(channelId: string): Promise<Channel | null> {
    try {
      const output = await this.call(() =>
        this.client.send(new GetChannelCommand({ arn: channelId })),
      );
      return output.channel ?? null;
    } catch (error) {
      if (error instanceof ResourceNotFoundException) {
        return null;
      }
      throw error;
    }
  }

  private async keyArns(channelId: string): Promise<string[]> {
    const output = await this.call(() =>
      this.client.send(new ListStreamKeysCommand({ channelArn: channelId })),
    );
    return (output.streamKeys ?? []).flatMap((key) =>
      key.arn === undefined ? [] : [key.arn],
    );
  }

  private async keyOf(channelId: string): Promise<string> {
    const [arn] = await this.keyArns(channelId);
    if (arn === undefined) {
      return '';
    }
    const output = await this.call(() =>
      this.client.send(new GetStreamKeyCommand({ arn })),
    );
    return output.streamKey?.value ?? '';
  }

  private async stateOf(channelId: string): Promise<LiveChannelState> {
    try {
      const output = await this.call(() =>
        this.client.send(new GetStreamCommand({ channelArn: channelId })),
      );
      return output.stream?.state === IvsLiveIngest.LIVE
        ? LiveChannelState.Live
        : LiveChannelState.Idle;
    } catch (error) {
      if (error instanceof ChannelNotBroadcasting) {
        return LiveChannelState.Idle;
      }
      throw error;
    }
  }

  private async call<T>(send: () => Promise<T>): Promise<T> {
    try {
      return await send();
    } catch (error) {
      if (
        error instanceof ResourceNotFoundException ||
        error instanceof ChannelNotBroadcasting
      ) {
        throw error;
      }
      if (error instanceof ValidationException) {
        throw MediaError.invalidMedia(error.message);
      }
      throw MediaError.providerUnavailable(
        error instanceof Error ? error.name : String(error),
      );
    }
  }

  private static protocolOf(channel: Channel): IngestProtocol {
    return channel.tags?.['protocol'] === IngestProtocol.Srt
      ? IngestProtocol.Srt
      : IngestProtocol.Rtmp;
  }

  private static channelOf(
    channel: Channel | undefined,
    protocol: IngestProtocol,
    streamKey: string,
    state: LiveChannelState,
  ): LiveChannel {
    if (channel?.arn === undefined || channel.ingestEndpoint === undefined) {
      throw MediaError.providerUnavailable('IVS returned no channel');
    }
    return {
      id: channel.arn,
      name: channel.name ?? '',
      protocol,
      ingestUrl: IvsLiveIngest.ingestUrlOf(channel, protocol, streamKey),
      streamKey,
      state,
      playbackPrefix: channel.playbackUrl ?? '',
    };
  }

  private static ingestUrlOf(
    channel: Channel,
    protocol: IngestProtocol,
    streamKey: string,
  ): string {
    if (protocol === IngestProtocol.Rtmp) {
      return `rtmps://${channel.ingestEndpoint}:${IvsLiveIngest.RTMPS_PORT}/app/`;
    }
    const endpoint = channel.srt?.endpoint ?? channel.ingestEndpoint;
    const passphrase = channel.srt?.passphrase;
    const query = new URLSearchParams({ streamid: streamKey });
    if (passphrase !== undefined) {
      query.set('passphrase', passphrase);
    }
    return `srt://${endpoint}:${IvsLiveIngest.SRT_PORT}?${query.toString()}`;
  }
}
