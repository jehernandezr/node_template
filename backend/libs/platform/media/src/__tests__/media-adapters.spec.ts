import { DurationMs } from '@platform/kernel';
import {
  FixedClock,
  SequentialIdGenerator,
  SequentialRandomSource,
} from '@platform/kernel/test-utils';
import { DerivedContentKeys } from '../derived-content-keys.ts';
import { EncodingLadder } from '../encoding-ladder.ts';
import { MediaErrorCode } from '../errors/media-error-code.enum.ts';
import { InMemoryLiveIngest } from '../in-memory-live-ingest.ts';
import { IngestProtocol } from '../ingest-protocol.enum.ts';
import { LiveChannelState } from '../live-channel-state.enum.ts';
import { ScriptedMediaTranscoder } from '../scripted-media-transcoder.ts';
import { SignedPlaybackAccess } from '../signed-playback-access.ts';
import { TranscodeStatus } from '../transcode-status.enum.ts';

const secret = (fill: number) => new Uint8Array(32).fill(fill);
const invalid = expect.objectContaining({ code: MediaErrorCode.InvalidMedia });

describe('ScriptedMediaTranscoder', () => {
  const request = {
    assetId: 'asset-1',
    inputKey: 'uploads/asset-1.mov',
    outputPrefix: 'videos/asset-1/',
    renditions: EncodingLadder.for({
      width: 1920,
      height: 1080,
      frameRate: 24,
    }),
    segmentSeconds: 6,
    contentId: null,
  };

  it('queues a job and moves it as the provider would', async () => {
    const transcoder = new ScriptedMediaTranscoder(new SequentialIdGenerator());
    const job = await transcoder.submit(request);

    expect(job).toMatchObject({
      assetId: 'asset-1',
      status: TranscodeStatus.Queued,
      progress: 0,
      error: null,
    });
    expect(transcoder.advance(job.id, 140)).toMatchObject({
      status: TranscodeStatus.Running,
      progress: 99,
    });
    transcoder.complete(job.id);
    await expect(transcoder.find(job.id)).resolves.toMatchObject({
      status: TranscodeStatus.Completed,
      progress: 100,
    });
    expect(transcoder.fail(job.id, 'codec')).toMatchObject({
      status: TranscodeStatus.Failed,
      error: 'codec',
    });
  });

  it('refuses a job without renditions or with long segments, and an unknown job', async () => {
    const transcoder = new ScriptedMediaTranscoder(new SequentialIdGenerator());

    await expect(
      transcoder.submit({ ...request, renditions: [] }),
    ).rejects.toMatchObject({ code: MediaErrorCode.InvalidMedia });
    await expect(
      transcoder.submit({ ...request, segmentSeconds: 20 }),
    ).rejects.toMatchObject({ code: MediaErrorCode.InvalidMedia });
    expect(() => transcoder.complete('missing')).toThrow(
      expect.objectContaining({ code: MediaErrorCode.UnknownJob }),
    );
    await expect(transcoder.find('missing')).resolves.toBeNull();
  });
});

describe('DerivedContentKeys', () => {
  it('gives each title its own stable key, and another secret other keys', async () => {
    const keys = new DerivedContentKeys(secret(7));
    const first = await keys.keyFor('title-1');

    await expect(keys.keyFor('title-1')).resolves.toEqual(first);
    expect(first.keyId).toMatch(/^[0-9a-f]{32}$/);
    expect(new Set([first.keyId, first.key, first.iv]).size).toBe(3);
    expect((await keys.keyFor('title-2')).key).not.toBe(first.key);
    expect(
      (await new DerivedContentKeys(secret(8)).keyFor('title-1')).key,
    ).not.toBe(first.key);
  });

  it('refuses a short secret and an empty title', async () => {
    expect(() => new DerivedContentKeys(new Uint8Array(16))).toThrow(
      'at least 32 bytes',
    );
    await expect(
      new DerivedContentKeys(secret(7)).keyFor(''),
    ).rejects.toMatchObject({ code: MediaErrorCode.InvalidMedia });
  });
});

describe('SignedPlaybackAccess', () => {
  const setup = () => {
    const clock = new FixedClock();
    return { clock, access: new SignedPlaybackAccess(secret(3), clock) };
  };

  it('opens the files under the prefix until the grant ends', async () => {
    const { clock, access } = setup();
    const grant = await access.grant(
      '/videos/asset-1/',
      new Date(clock.now().getTime() + DurationMs.Hour),
    );

    expect(
      access.allows(grant.cookies, '/videos/asset-1/720p/segment-3.m4s'),
    ).toBe(true);
    expect(access.allows(grant.cookies, '/videos/asset-2/master.m3u8')).toBe(
      false,
    );
    expect(
      access.allows(grant.cookies, '/videos/asset-1/../asset-2/master.m3u8'),
    ).toBe(false);
    clock.advance(DurationMs.Hour);
    expect(access.allows(grant.cookies, '/videos/asset-1/master.m3u8')).toBe(
      false,
    );
  });

  it('refuses forged cookies and cookies of another secret', async () => {
    const { clock, access } = setup();
    const until = new Date(clock.now().getTime() + DurationMs.Hour);
    const grant = await access.grant('/videos/asset-1/', until);
    const other = await new SignedPlaybackAccess(secret(4), clock).grant(
      '/videos/',
      until,
    );
    const forged = {
      ...grant.cookies,
      [SignedPlaybackAccess.POLICY_COOKIE]:
        other.cookies[SignedPlaybackAccess.POLICY_COOKIE] ?? '',
    };

    expect(access.allows(other.cookies, '/videos/asset-1/master.m3u8')).toBe(
      false,
    );
    expect(access.allows(forged, '/videos/asset-1/master.m3u8')).toBe(false);
    expect(access.allows({}, '/videos/asset-1/master.m3u8')).toBe(false);
  });

  it('refuses a bad prefix and an end in the past or more than a day away', async () => {
    const { clock, access } = setup();
    const at = (ms: number) => new Date(clock.now().getTime() + ms);

    await expect(access.grant('videos/', at(DurationMs.Hour))).rejects.toEqual(
      invalid,
    );
    await expect(
      access.grant('/videos/*', at(DurationMs.Hour)),
    ).rejects.toEqual(invalid);
    await expect(access.grant('/videos/', at(0))).rejects.toEqual(invalid);
    await expect(
      access.grant('/videos/', at(DurationMs.Day + DurationMs.Second)),
    ).rejects.toEqual(invalid);
  });
});

describe('InMemoryLiveIngest', () => {
  const setup = () =>
    new InMemoryLiveIngest(
      new SequentialIdGenerator(),
      new SequentialRandomSource(),
      'ingest.localhost',
    );

  it('creates idle channels with RTMP or SRT endpoints and a playback prefix', async () => {
    const ingest = setup();

    const rtmp = await ingest.create(' Main stage ', IngestProtocol.Rtmp);
    const srt = await ingest.create('Studio', IngestProtocol.Srt);

    expect(rtmp).toMatchObject({
      name: 'Main stage',
      ingestUrl: 'rtmp://ingest.localhost:1935/live',
      state: LiveChannelState.Idle,
      playbackPrefix: `/live/${rtmp.id}/`,
    });
    expect(srt.ingestUrl).toBe(
      `srt://ingest.localhost:9000?streamid=${srt.id}`,
    );
    expect(rtmp.streamKey).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it('rotates the stream key, goes on air and deletes the channel', async () => {
    const ingest = setup();
    const channel = await ingest.create('Main stage', IngestProtocol.Rtmp);

    const rotated = await ingest.rotateKey(channel.id);
    ingest.setState(channel.id, LiveChannelState.Live);

    expect(rotated.streamKey).not.toBe(channel.streamKey);
    await expect(ingest.find(channel.id)).resolves.toMatchObject({
      state: LiveChannelState.Live,
      streamKey: rotated.streamKey,
    });
    await ingest.delete(channel.id);
    await expect(ingest.find(channel.id)).resolves.toBeNull();
    await expect(ingest.rotateKey(channel.id)).rejects.toMatchObject({
      code: MediaErrorCode.UnknownChannel,
    });
  });

  it('refuses an empty or long name', async () => {
    await expect(setup().create(' ', IngestProtocol.Rtmp)).rejects.toEqual(
      invalid,
    );
    await expect(
      setup().create('x'.repeat(101), IngestProtocol.Srt),
    ).rejects.toEqual(invalid);
  });
});
