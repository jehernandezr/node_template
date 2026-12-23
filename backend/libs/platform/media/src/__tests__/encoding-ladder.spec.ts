import { MediaErrorCode } from '../errors/media-error-code.enum.ts';
import { EncodingLadder } from '../encoding-ladder.ts';
import { StreamingManifests } from '../streaming-manifests.ts';

describe('EncodingLadder', () => {
  it('builds the full ladder for a 1080p source, best first', () => {
    const ladder = EncodingLadder.for({
      width: 1920,
      height: 1080,
      frameRate: 30,
    });

    expect(ladder.map((rung) => `${rung.width}x${rung.height}`)).toEqual([
      '1920x1080',
      '1280x720',
      '960x540',
      '640x360',
    ]);
    expect(ladder[0]).toMatchObject({
      name: '1080p',
      frameRate: 30,
      videoBitrate: 6_000_000,
      audioBitrate: 128_000,
      videoCodec: 'avc1.640028',
      audioCodec: 'mp4a.40.2',
    });
  });

  it('never upscales and keeps a vertical video vertical', () => {
    const ladder = EncodingLadder.for({
      width: 720,
      height: 1280,
      frameRate: 60,
    });

    expect(ladder.map((rung) => `${rung.width}x${rung.height}`)).toEqual([
      '608x1080',
      '406x720',
      '304x540',
      '202x360',
    ]);
    expect(
      EncodingLadder.for({ width: 1280, height: 720, frameRate: 25 }).map(
        (rung) => rung.name,
      ),
    ).toEqual(['720p', '540p', '360p']);
  });

  it('gives a source under 360p one rendition of its own size', () => {
    expect(
      EncodingLadder.for({ width: 427, height: 241, frameRate: 120 }),
    ).toEqual([
      expect.objectContaining({
        name: '240p',
        width: 426,
        height: 240,
        frameRate: 60,
        videoBitrate: 533_333,
      }),
    ]);
  });

  it.each([
    { width: 0, height: 1080, frameRate: 30 },
    { width: 1920.5, height: 1080, frameRate: 30 },
    { width: 9000, height: 1080, frameRate: 30 },
    { width: 1920, height: 1080, frameRate: 0 },
  ])('refuses a source out of range', (source) => {
    expect(() => EncodingLadder.for(source)).toThrow(
      expect.objectContaining({ code: MediaErrorCode.InvalidMedia }),
    );
  });
});

describe('StreamingManifests', () => {
  const ladder = EncodingLadder.for({
    width: 1280,
    height: 720,
    frameRate: 30,
  });

  it('lists every rendition and the audio group in the HLS multivariant playlist', () => {
    expect(StreamingManifests.hlsMultivariant(ladder)).toBe(
      [
        '#EXTM3U',
        '#EXT-X-VERSION:7',
        '#EXT-X-INDEPENDENT-SEGMENTS',
        '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="default",DEFAULT=YES,AUTOSELECT=YES,URI="audio/playlist.m3u8"',
        '#EXT-X-STREAM-INF:BANDWIDTH=3128000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2",FRAME-RATE=30.000,AUDIO="audio"',
        '720p/playlist.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=2128000,RESOLUTION=960x540,CODECS="avc1.64001f,mp4a.40.2",FRAME-RATE=30.000,AUDIO="audio"',
        '540p/playlist.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=928000,RESOLUTION=640x360,CODECS="avc1.64001e,mp4a.40.2",FRAME-RATE=30.000,AUDIO="audio"',
        '360p/playlist.m3u8',
        '',
      ].join('\n'),
    );
  });

  it('writes an encrypted VOD media playlist over the CMAF segments', () => {
    expect(
      StreamingManifests.hlsMedia([6, 6, 2.5], {
        method: 'SAMPLE-AES',
        uri: 'skd://title-1',
        keyFormat: 'com.apple.streamingkeydelivery',
      }),
    ).toBe(
      [
        '#EXTM3U',
        '#EXT-X-VERSION:7',
        '#EXT-X-TARGETDURATION:6',
        '#EXT-X-MEDIA-SEQUENCE:1',
        '#EXT-X-PLAYLIST-TYPE:VOD',
        '#EXT-X-INDEPENDENT-SEGMENTS',
        '#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://title-1",KEYFORMAT="com.apple.streamingkeydelivery"',
        '#EXT-X-MAP:URI="init.mp4"',
        '#EXTINF:6.000,',
        'segment-1.m4s',
        '#EXTINF:6.000,',
        'segment-2.m4s',
        '#EXTINF:2.500,',
        'segment-3.m4s',
        '#EXT-X-ENDLIST',
        '',
      ].join('\n'),
    );
  });

  it('writes a DASH manifest over the same files, with CENC when there is a key', () => {
    const mpd = StreamingManifests.dash(
      ladder,
      94.5,
      6,
      '0123456789abcdef0123456789abcdef',
    );

    expect(mpd).toContain('mediaPresentationDuration="PT94.5S"');
    expect(mpd).toContain(
      'cenc:default_KID="01234567-89ab-cdef-0123-456789abcdef"',
    );
    expect(mpd).toContain(
      '<Representation id="540p" bandwidth="2000000" width="960" height="540" frameRate="30" codecs="avc1.64001f">',
    );
    expect(mpd).toContain(
      'initialization="audio/init.mp4" media="audio/segment-$Number$.m4s"',
    );
    expect(mpd.match(/<Representation /g)).toHaveLength(4);
    expect(StreamingManifests.dash(ladder, 10, 6, null)).not.toContain(
      'ContentProtection',
    );
  });

  it('refuses an empty or repeated ladder, empty segments and a bad key id', () => {
    const invalid = expect.objectContaining({
      code: MediaErrorCode.InvalidMedia,
    });
    expect(() => StreamingManifests.hlsMultivariant([])).toThrow(invalid);
    expect(() =>
      StreamingManifests.hlsMultivariant([...ladder, ...ladder]),
    ).toThrow(invalid);
    expect(() => StreamingManifests.hlsMedia([], null)).toThrow(invalid);
    expect(() => StreamingManifests.dash(ladder, 10, 6, 'ABC')).toThrow(
      invalid,
    );
  });
});
