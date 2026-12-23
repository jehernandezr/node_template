import { createVerify, generateKeyPairSync } from 'node:crypto';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { MediaErrorCode } from '@platform/media';
import { CloudFrontPlaybackAccess } from '../cloudfront-playback-access.ts';

const unsafe = (value: string): Buffer =>
  Buffer.from(
    value.replaceAll('-', '+').replaceAll('_', '=').replaceAll('~', '/'),
    'base64',
  );

describe('CloudFrontPlaybackAccess', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const clock = new FixedClock();
  const access = new CloudFrontPlaybackAccess(
    'media.example.test',
    'K2JCJMDEHXQW5F',
    privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    clock,
  );

  it('signs a custom policy for every file under the prefix until the end', async () => {
    const until = new Date(clock.now().getTime() + DurationMs.Hour);

    const grant = await access.grant('/videos/asset-1/', until);

    const policy = unsafe(grant.cookies['CloudFront-Policy'] ?? '');
    expect(JSON.parse(policy.toString())).toEqual({
      Statement: [
        {
          Resource: 'https://media.example.test/videos/asset-1/*',
          Condition: {
            DateLessThan: { 'AWS:EpochTime': until.getTime() / 1000 },
          },
        },
      ],
    });
    expect(
      createVerify('RSA-SHA1')
        .update(policy)
        .verify(publicKey, unsafe(grant.cookies['CloudFront-Signature'] ?? '')),
    ).toBe(true);
    expect(grant.cookies['CloudFront-Key-Pair-Id']).toBe('K2JCJMDEHXQW5F');
    expect(Object.values(grant.cookies).join('')).not.toMatch(/[+=/]/);
  });

  it('refuses a grant longer than a day', async () => {
    await expect(
      access.grant(
        '/videos/',
        new Date(clock.now().getTime() + 2 * DurationMs.Day),
      ),
    ).rejects.toMatchObject({ code: MediaErrorCode.InvalidMedia });
  });
});
