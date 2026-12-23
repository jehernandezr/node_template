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
  ThrottlingException,
  type CreateChannelCommandInput,
} from '@aws-sdk/client-ivs';
import {
  IngestProtocol,
  LiveChannelState,
  MediaErrorCode,
} from '@platform/media';
import { FakeIvsClient } from '../../__tests__/utils/index.ts';
import { IvsLiveIngest } from '../ivs-live-ingest.ts';

const ARN = 'arn:aws:ivs:us-east-1:000000000000:channel/abc';
const KEY_ARN = 'arn:aws:ivs:us-east-1:000000000000:stream-key/k1';
const metadata = { $metadata: {} };
const CHANNEL = {
  arn: ARN,
  name: 'Concert',
  ingestEndpoint: 'abc.global-contribute.live-video.net',
  playbackUrl: 'https://abc.playback.live-video.net/api/video/v1/x.m3u8',
  srt: {
    endpoint: 'abc.srt.live-video.net',
    passphrase: 'srt-passphrase',
  },
};

const setup = () => {
  const client = new FakeIvsClient()
    .on(CreateChannelCommand, ({ tags }: CreateChannelCommandInput) => ({
      channel: { ...CHANNEL, tags },
      streamKey: { arn: KEY_ARN, value: 'sk_first' },
    }))
    .on(GetChannelCommand, ({ arn }) => {
      if (arn !== ARN) {
        throw new ResourceNotFoundException({ message: 'none', ...metadata });
      }
      return { channel: { ...CHANNEL, tags: { protocol: 'srt' } } };
    })
    .on(ListStreamKeysCommand, () => ({ streamKeys: [{ arn: KEY_ARN }] }))
    .on(GetStreamKeyCommand, () => ({
      streamKey: { arn: KEY_ARN, value: 'sk_first' },
    }))
    .on(GetStreamCommand, () => ({ stream: { state: 'LIVE' } }))
    .on(CreateStreamKeyCommand, () => ({
      streamKey: { arn: 'k2', value: 'sk_second' },
    }));
  return { client, ingest: new IvsLiveIngest(client) };
};

describe('IvsLiveIngest', () => {
  it('creates a low-latency channel with its RTMPS ingest and key', async () => {
    const { client, ingest } = setup();

    const channel = await ingest.create('Concert', IngestProtocol.Rtmp);

    expect(channel).toEqual({
      id: ARN,
      name: 'Concert',
      protocol: IngestProtocol.Rtmp,
      ingestUrl: 'rtmps://abc.global-contribute.live-video.net:443/app/',
      streamKey: 'sk_first',
      state: LiveChannelState.Idle,
      playbackPrefix: CHANNEL.playbackUrl,
    });
    expect(client.inputsOf(CreateChannelCommand)).toEqual([
      {
        name: 'Concert',
        type: 'STANDARD',
        latencyMode: 'LOW',
        tags: { protocol: IngestProtocol.Rtmp },
      },
    ]);
  });

  it('reads a channel on air with its SRT ingest, and nothing for an unknown one', async () => {
    const { ingest } = setup();

    const channel = await ingest.find(ARN);

    expect(channel).toMatchObject({
      protocol: IngestProtocol.Srt,
      state: LiveChannelState.Live,
      streamKey: 'sk_first',
      ingestUrl:
        'srt://abc.srt.live-video.net:9000?streamid=sk_first&passphrase=srt-passphrase',
    });
    await expect(ingest.find('other')).resolves.toBeNull();
  });

  it('replaces the stream key so the old one stops working', async () => {
    const { client, ingest } = setup();
    client.on(GetStreamCommand, () => {
      throw new ChannelNotBroadcasting({ message: 'off', ...metadata });
    });

    const channel = await ingest.rotateKey(ARN);

    expect(client.inputsOf(DeleteStreamKeyCommand)).toEqual([{ arn: KEY_ARN }]);
    expect(channel).toMatchObject({
      streamKey: 'sk_second',
      state: LiveChannelState.Idle,
    });
    await expect(ingest.rotateKey('other')).rejects.toMatchObject({
      code: MediaErrorCode.UnknownChannel,
    });
  });

  it('stops and deletes a channel, and deleting a missing one is a no-op', async () => {
    const { client, ingest } = setup();
    client
      .on(StopStreamCommand, () => {
        throw new ChannelNotBroadcasting({ message: 'off', ...metadata });
      })
      .on(DeleteChannelCommand, ({ arn }) => {
        if (arn !== ARN) {
          throw new ResourceNotFoundException({ message: 'none', ...metadata });
        }
        return {};
      });

    await ingest.delete(ARN);
    await ingest.delete('other');

    expect(client.inputsOf(DeleteChannelCommand)).toEqual([
      { arn: ARN },
      { arn: 'other' },
    ]);
  });

  it('reports a throttled IVS as unavailable', async () => {
    const { client, ingest } = setup();
    client.on(CreateChannelCommand, () => {
      throw new ThrottlingException({ message: 'slow', ...metadata });
    });

    await expect(
      ingest.create('Concert', IngestProtocol.Rtmp),
    ).rejects.toMatchObject({ code: MediaErrorCode.ProviderUnavailable });
  });
});
