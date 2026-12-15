import type { SignedUrl } from '../../../signed-url.ts';
import type { LinkFollower } from '../file-storage-contract.ts';
import type { LinkResponse } from '../link-response.ts';

/** Follows a signed link over the network with `fetch`, as a browser would. */
export class FetchLinkFollower implements LinkFollower {
  /** @inheritdoc */
  async follow(
    link: SignedUrl,
    body?: Uint8Array,
    headers?: Readonly<Record<string, string>>,
  ): Promise<LinkResponse> {
    const response = await fetch(link.url, {
      method: link.method,
      headers: { ...link.headers, ...headers },
      ...(body === undefined ? {} : { body }),
    });
    return {
      status: response.status,
      body: new Uint8Array(await response.arrayBuffer()),
      headers: Object.fromEntries(response.headers.entries()),
    };
  }
}
