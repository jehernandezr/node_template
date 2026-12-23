import {
  BadRequestException,
  CreateJobCommand,
  GetJobCommand,
  NotFoundException,
  TooManyRequestsException,
} from '@aws-sdk/client-mediaconvert';
import {
  DerivedContentKeys,
  EncodingLadder,
  MediaErrorCode,
  TranscodeStatus,
  type TranscodeRequest,
} from '@platform/media';
import { FakeMediaConvertClient } from '../../__tests__/utils/index.ts';
import { MediaConvertTranscoder } from '../mediaconvert-transcoder.ts';

const OPTIONS = {
  bucket: 'media-bucket',
  roleArn: 'arn:aws:iam::000000000000:role/mediaconvert',
  queueArn: null,
  keyServerUrl: 'https://keys.example.com/v1/keys',
};
const keys = new DerivedContentKeys(new Uint8Array(32).fill(7));
const REQUEST: TranscodeRequest = {
  assetId: 'asset-1',
  inputKey: 'uploads/asset-1.mov',
  outputPrefix: 'videos/asset-1',
  renditions: EncodingLadder.for({ width: 1920, height: 1080, frameRate: 30 }),
  segmentSeconds: 6,
  contentId: null,
};
const metadata = { $metadata: {} };

const setup = () => {
  const client = new FakeMediaConvertClient().on(CreateJobCommand, () => ({
    Job: {
      Id: 'job-1',
      Status: 'SUBMITTED',
      UserMetadata: { assetId: 'asset-1', outputPrefix: 'videos/asset-1' },
    },
  }));
  return {
    client,
    transcoder: new MediaConvertTranscoder(client, keys, OPTIONS),
  };
};

describe('MediaConvertTranscoder', () => {
  it('queues one CMAF group with every rendition, the audio and both manifests', async () => {
    const { client, transcoder } = setup();

    const job = await transcoder.submit(REQUEST);

    expect(job).toEqual({
      id: 'job-1',
      assetId: 'asset-1',
      status: TranscodeStatus.Queued,
      progress: 0,
      outputPrefix: 'videos/asset-1',
      error: null,
    });
    const [input] = client.inputsOf(CreateJobCommand);
    const group = input?.Settings?.OutputGroups?.[0];
    expect(input?.Role).toBe(OPTIONS.roleArn);
    expect(input?.Settings?.Inputs?.[0]?.FileInput).toBe(
      's3://media-bucket/uploads/asset-1.mov',
    );
    expect(group?.OutputGroupSettings?.CmafGroupSettings).toMatchObject({
      Destination: 's3://media-bucket/videos/asset-1/master',
      SegmentLength: 6,
      WriteHlsManifest: 'ENABLED',
      WriteDashManifest: 'ENABLED',
    });
    expect(group?.OutputGroupSettings?.CmafGroupSettings?.Encryption).toBe(
      undefined,
    );
    expect(group?.Outputs?.map((output) => output.NameModifier)).toEqual([
      ...REQUEST.renditions.map((rendition) => `_${rendition.name}`),
      '_audio',
    ]);
    expect(
      group?.Outputs?.[0]?.VideoDescription?.CodecSettings?.H264Settings,
    ).toMatchObject({
      MaxBitrate: REQUEST.renditions[0]?.videoBitrate,
      GopSize: 6,
      FramerateNumerator: 30_000,
    });
  });

  it('encrypts a title with its static key and the key server URL', async () => {
    const { client, transcoder } = setup();
    const key = await keys.keyFor('film-1');

    await transcoder.submit({ ...REQUEST, contentId: 'film-1' });

    const encryption =
      client.inputsOf(CreateJobCommand)[0]?.Settings?.OutputGroups?.[0]
        ?.OutputGroupSettings?.CmafGroupSettings?.Encryption;
    expect(encryption).toMatchObject({
      EncryptionMethod: 'SAMPLE_AES',
      Type: 'STATIC_KEY',
      ConstantInitializationVector: key.iv,
      StaticKeyProvider: {
        StaticKeyValue: key.key,
        Url: 'https://keys.example.com/v1/keys/film-1',
      },
    });
  });

  it('reads the progress, the end and the failure of a job', async () => {
    const { client, transcoder } = setup();
    client.on(GetJobCommand, ({ Id }) => {
      if (Id === 'missing') {
        throw new NotFoundException({ message: 'no job', ...metadata });
      }
      return {
        Job: {
          Id,
          Status: Id === 'running' ? 'PROGRESSING' : 'ERROR',
          JobPercentComplete: 40,
          ErrorMessage: 'Unsupported codec',
          UserMetadata: { assetId: 'asset-1', outputPrefix: 'videos/a' },
        },
      };
    });

    await expect(transcoder.find('running')).resolves.toMatchObject({
      status: TranscodeStatus.Running,
      progress: 40,
      assetId: 'asset-1',
      error: null,
    });
    await expect(transcoder.find('broken')).resolves.toMatchObject({
      status: TranscodeStatus.Failed,
      error: 'Unsupported codec',
    });
    await expect(transcoder.find('missing')).resolves.toBeNull();
  });

  it('rejects a request MediaConvert cannot take and reports a throttled one as unavailable', async () => {
    const { client, transcoder } = setup();

    await expect(
      transcoder.submit({ ...REQUEST, renditions: [] }),
    ).rejects.toMatchObject({ code: MediaErrorCode.InvalidMedia });
    client.on(CreateJobCommand, () => {
      throw new BadRequestException({ message: 'bad input', ...metadata });
    });
    await expect(transcoder.submit(REQUEST)).rejects.toMatchObject({
      code: MediaErrorCode.InvalidMedia,
    });
    client.on(CreateJobCommand, () => {
      throw new TooManyRequestsException({ message: 'slow', ...metadata });
    });
    await expect(transcoder.submit(REQUEST)).rejects.toMatchObject({
      code: MediaErrorCode.ProviderUnavailable,
    });
  });
});
