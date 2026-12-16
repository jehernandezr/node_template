import type { SignedUrl } from '../../../signed-url.ts';
import type { LinkFollower } from '../file-storage-contract.ts';
import type { LinkResponse } from '../link-response.ts';
import { FetchLinkFollower } from './fetch-link-follower.ts';

/** Follows links signed for one origin against another, such as a test server on a random port. */
export class RebasedLinkFollower implements LinkFollower {
  private readonly fetcher = new FetchLinkFollower();

  constructor(
    private readonly signedOrigin: string,
    private readonly actualOrigin: string,
  ) {}

  /** @inheritdoc */
  follow(
    link: SignedUrl,
    body?: Uint8Array,
    headers?: Readonly<Record<string, string>>,
  ): Promise<LinkResponse> {
    return this.fetcher.follow(
      { ...link, url: link.url.replace(this.signedOrigin, this.actualOrigin) },
      body,
      headers,
    );
  }
}
