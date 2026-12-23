import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Clock } from '@platform/kernel';
import type { PlaybackGrant } from './media-types.ts';
import { PlaybackAccess } from './playback-access.ts';

interface GrantPolicy {
  readonly prefix: string;
  readonly expires: number;
}

/**
 * `PlaybackAccess` of local runs and tests, and of a media server of our own: the cookies carry the prefix and the end
 * time signed with HMAC-SHA256, and `allows` checks them on each request, as CloudFront does with its signed cookies.
 */
export class SignedPlaybackAccess extends PlaybackAccess {
  static readonly POLICY_COOKIE = 'Media-Policy';
  static readonly SIGNATURE_COOKIE = 'Media-Signature';
  private static readonly MIN_SECRET_BYTES = 32;

  /**
   * @param secret The signing secret, at least 32 bytes.
   * @param clock Tells the current time.
   */
  constructor(
    private readonly secret: Uint8Array,
    private readonly clock: Clock,
  ) {
    super();
    if (secret.length < SignedPlaybackAccess.MIN_SECRET_BYTES) {
      throw new Error(
        `the playback signing secret has at least ${SignedPlaybackAccess.MIN_SECRET_BYTES} bytes`,
      );
    }
  }

  /**
   * Signs a policy for the prefix and the end time.
   * @param resourcePrefix Path on the media domain, starting with `/`.
   * @param expiresAt When the access ends, at most a day away.
   * @returns The policy and signature cookies.
   * @throws MediaError `INVALID_MEDIA` for a bad prefix or time.
   */
  async grant(resourcePrefix: string, expiresAt: Date): Promise<PlaybackGrant> {
    PlaybackAccess.check(resourcePrefix, expiresAt, this.clock.now());
    const policy: GrantPolicy = {
      prefix: resourcePrefix,
      expires: Math.floor(expiresAt.getTime() / 1000),
    };
    const encoded = Buffer.from(JSON.stringify(policy)).toString('base64url');
    return {
      resourcePrefix,
      expiresAt,
      cookies: {
        [SignedPlaybackAccess.POLICY_COOKIE]: encoded,
        [SignedPlaybackAccess.SIGNATURE_COOKIE]: this.sign(encoded),
      },
    };
  }

  /**
   * Tells whether the cookies of a request open a path.
   * @param cookies The cookies the player sent.
   * @param path The requested path on the media domain.
   * @returns True when the signature is ours, the time has not passed and the path is under the prefix.
   */
  allows(cookies: Readonly<Record<string, string>>, path: string): boolean {
    const encoded = cookies[SignedPlaybackAccess.POLICY_COOKIE];
    const signature = cookies[SignedPlaybackAccess.SIGNATURE_COOKIE];
    if (encoded === undefined || signature === undefined) {
      return false;
    }
    const expected = Buffer.from(this.sign(encoded));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      return false;
    }
    const policy = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as GrantPolicy;
    return (
      policy.expires * 1000 > this.clock.now().getTime() &&
      path.startsWith(policy.prefix) &&
      !path.includes('..')
    );
  }

  private sign(encoded: string): string {
    return createHmac('sha256', this.secret)
      .update(encoded)
      .digest('base64url');
  }
}
