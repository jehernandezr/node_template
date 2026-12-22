import { FileKeys } from '../../../file-keys.ts';
import type { FileStorage } from '../../../file-storage.ts';
import { ServedLinkPurpose } from '../../../served-link-purpose.enum.ts';
import { ServedLinks } from '../../../served-links.ts';
import type { SignedUrl } from '../../../signed-url.ts';
import type { LinkFollower } from '../file-storage-contract.ts';
import type { LinkResponse } from '../link-response.ts';

/**
 * Follows `ServedLinks` links in process, doing what the `files` service does with
 * them: checks the token, the method, the type and the size, then writes or reads
 * the storage.
 */
export class ServedLinkFollower implements LinkFollower {
  constructor(
    private readonly links: ServedLinks,
    private readonly storage: FileStorage,
  ) {}

  /** @inheritdoc */
  async follow(
    link: SignedUrl,
    body?: Uint8Array,
    headers?: Readonly<Record<string, string>>,
  ): Promise<LinkResponse> {
    const token = new URL(link.url).searchParams.get('token') ?? '';
    const claims = this.links.verify(token);
    const sent = { ...link.headers, ...headers };
    if (claims === null) {
      return ServedLinkFollower.status(403);
    }
    if (claims.purpose === ServedLinkPurpose.UploadPart) {
      if (body === undefined || body.length !== claims.size) {
        return ServedLinkFollower.status(403);
      }
      await this.storage.putPart(
        claims.key,
        claims.uploadId ?? '',
        claims.partNumber ?? 0,
        body,
      );
      return ServedLinkFollower.status(200);
    }
    if (claims.purpose === ServedLinkPurpose.Upload) {
      if (
        body === undefined ||
        sent['content-type'] !== claims.contentType ||
        body.length !== claims.size
      ) {
        return ServedLinkFollower.status(403);
      }
      if (
        claims.sha256 !== undefined &&
        (sent[ServedLinks.CHECKSUM_HEADER] !== claims.sha256 ||
          FileKeys.sha256Of(body) !== claims.sha256)
      ) {
        return ServedLinkFollower.status(400);
      }
      await this.storage.put(
        claims.key,
        body,
        claims.contentType,
        claims.sha256,
      );
      return ServedLinkFollower.status(200);
    }
    const stored = await this.storage.get(claims.key);
    if (stored === null) {
      return ServedLinkFollower.status(404);
    }
    return {
      status: 200,
      body: Buffer.concat(await stored.body.toArray()),
      headers: {
        'content-type': stored.head.contentType,
        'content-disposition': claims.contentDisposition ?? 'inline',
      },
    };
  }

  private static status(status: number): LinkResponse {
    return { status, body: new Uint8Array(), headers: {} };
  }
}
