import { createSign } from 'node:crypto';
import type { Clock } from '@platform/kernel';
import { PlaybackAccess, type PlaybackGrant } from '@platform/media';

/**
 * `PlaybackAccess` with CloudFront signed cookies and a custom policy: one set of cookies opens every manifest and
 * segment under the prefix until the end time. The private key belongs to a public key of the distribution's trusted
 * key group, and comes from the secrets store.
 */
export class CloudFrontPlaybackAccess extends PlaybackAccess {
  static readonly POLICY_COOKIE = 'CloudFront-Policy';
  static readonly SIGNATURE_COOKIE = 'CloudFront-Signature';
  static readonly KEY_PAIR_COOKIE = 'CloudFront-Key-Pair-Id';

  /**
   * @param domain The distribution's domain, such as `media.example.com`.
   * @param keyPairId Id of the CloudFront public key.
   * @param privateKeyPem The matching RSA private key, in PEM.
   * @param clock Tells the current time.
   */
  constructor(
    private readonly domain: string,
    private readonly keyPairId: string,
    private readonly privateKeyPem: string,
    private readonly clock: Clock,
  ) {
    super();
  }

  /**
   * Signs a custom policy for every file under the prefix with the distribution's key.
   * @param resourcePrefix Path on the media domain, starting with `/`.
   * @param expiresAt When the access ends, at most a day away.
   * @returns The `CloudFront-Policy`, `CloudFront-Signature` and `CloudFront-Key-Pair-Id` cookies.
   * @throws MediaError `INVALID_MEDIA` for a bad prefix or time.
   */
  async grant(resourcePrefix: string, expiresAt: Date): Promise<PlaybackGrant> {
    PlaybackAccess.check(resourcePrefix, expiresAt, this.clock.now());
    const policy = JSON.stringify({
      Statement: [
        {
          Resource: `https://${this.domain}${resourcePrefix}*`,
          Condition: {
            DateLessThan: {
              'AWS:EpochTime': Math.floor(expiresAt.getTime() / 1000),
            },
          },
        },
      ],
    });
    const signature = createSign('RSA-SHA1')
      .update(policy)
      .sign(this.privateKeyPem);
    return {
      resourcePrefix,
      expiresAt,
      cookies: {
        [CloudFrontPlaybackAccess.POLICY_COOKIE]: CloudFrontPlaybackAccess.safe(
          Buffer.from(policy),
        ),
        [CloudFrontPlaybackAccess.SIGNATURE_COOKIE]:
          CloudFrontPlaybackAccess.safe(signature),
        [CloudFrontPlaybackAccess.KEY_PAIR_COOKIE]: this.keyPairId,
      },
    };
  }

  private static safe(bytes: Buffer): string {
    return bytes
      .toString('base64')
      .replaceAll('+', '-')
      .replaceAll('=', '_')
      .replaceAll('/', '~');
  }
}
