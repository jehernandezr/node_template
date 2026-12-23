import { DurationMs } from '@platform/kernel';
import { MediaError } from './errors/media-error.ts';
import type { PlaybackGrant } from './media-types.ts';

/**
 * Port to the CDN's access control for paid or private video: the API, once it checked the viewer may watch, grants
 * cookies that open every file under a prefix (the manifests and all segments) until a moment. CloudFront signed
 * cookies in AWS.
 */
export abstract class PlaybackAccess {
  /**
   * Grants access to the files under a prefix.
   * @param resourcePrefix Path on the media domain, starting with `/`, such as `/videos/<id>/`.
   * @param expiresAt When the access ends, at most a day away.
   * @returns The cookies to set on the media domain.
   * @throws MediaError `INVALID_MEDIA` for a bad prefix or time.
   */
  abstract grant(
    resourcePrefix: string,
    expiresAt: Date,
  ): Promise<PlaybackGrant>;

  /** Longest access a grant gives, so a leaked cookie does not open the video for good. */
  static readonly MAX_GRANT_MS = DurationMs.Day;
  private static readonly PREFIX = /^\/[A-Za-z0-9._~\-/]{0,511}$/;

  /**
   * Checks a grant before an adapter signs it.
   * @param resourcePrefix Path on the media domain.
   * @param expiresAt When the access ends.
   * @param now The current time.
   * @throws MediaError `INVALID_MEDIA` for a prefix with other characters than a path, or an end in the past or more
   * than a day away.
   */
  protected static check(
    resourcePrefix: string,
    expiresAt: Date,
    now: Date,
  ): void {
    if (!PlaybackAccess.PREFIX.test(resourcePrefix)) {
      throw MediaError.invalidMedia(
        'the prefix is a path of up to 512 characters starting with /',
      );
    }
    const left = expiresAt.getTime() - now.getTime();
    if (left <= 0 || left > PlaybackAccess.MAX_GRANT_MS) {
      throw MediaError.invalidMedia('a grant ends within the next day');
    }
  }
}
