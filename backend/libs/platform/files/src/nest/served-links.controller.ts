import { Controller, Get, Inject, Put, Query, Req, Res } from '@nestjs/common';
import { HttpProblemError } from '@platform/http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pipeline } from 'node:stream/promises';
import { FileKeys } from '../file-keys.ts';
import { FileStorage } from '../file-storage.ts';
import type { ServedLinkClaims } from '../served-link-claims.ts';
import { ServedLinkPurpose } from '../served-link-purpose.enum.ts';
import { ServedLinks } from '../served-links.ts';

/**
 * Serves the links `ServedLinks` signs, for a storage without presigned URLs. It
 * stays out of the service contract, as the health endpoints do: the token is the
 * credential, and the body is the file's bytes, not JSON. The service lists
 * `ServedLinks.PATH` in `rawBodyPaths` of `HttpModule`. A forged or expired token
 * answers 404, so the endpoint does not confirm which files exist; so does every
 * link when the service binds `ServedLinks` to `null` because its storage
 * presigns its own links.
 */
@Controller(ServedLinks.PATH)
export class ServedLinksController {
  constructor(
    @Inject(ServedLinks) private readonly links: ServedLinks | null,
    @Inject(FileStorage) private readonly storage: FileStorage,
  ) {}

  /**
   * Stores the bytes of an upload link when the type and size are the signed ones, or the part of a part link when
   * its size is the signed one.
   * @param token Signed token of the link.
   * @param request The upload, read as a stream.
   * @param response Answered 204 when stored.
   */
  @Put()
  async upload(
    @Query('token') token: string | undefined,
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
  ): Promise<void> {
    const claims = this.claimsOf(
      token,
      ServedLinkPurpose.Upload,
      ServedLinkPurpose.UploadPart,
    );
    if (claims.purpose === ServedLinkPurpose.UploadPart) {
      await this.storage.putPart(
        claims.key,
        claims.uploadId ?? '',
        claims.partNumber ?? 0,
        await ServedLinksController.read(request, claims.size ?? 0),
      );
      response.statusCode = 204;
      response.end();
      return;
    }
    if (request.headers['content-type'] !== claims.contentType) {
      throw HttpProblemError.unsupportedMediaType();
    }
    const bytes = await ServedLinksController.read(request, claims.size ?? 0);
    if (
      claims.sha256 !== undefined &&
      (request.headers[ServedLinks.CHECKSUM_HEADER] !== claims.sha256 ||
        FileKeys.sha256Of(bytes) !== claims.sha256)
    ) {
      throw HttpProblemError.malformedBody();
    }
    await this.storage.put(
      claims.key,
      bytes,
      claims.contentType ?? '',
      claims.sha256,
    );
    response.statusCode = 204;
    response.end();
  }

  /**
   * Streams the bytes of a download link with the signed `Content-Disposition`.
   * @param token Signed token of the link.
   * @param response The file's bytes.
   */
  @Get()
  async download(
    @Query('token') token: string | undefined,
    @Res() response: ServerResponse,
  ): Promise<void> {
    const claims = this.claimsOf(token, ServedLinkPurpose.Download);
    const stored = await this.storage.get(claims.key);
    if (stored === null) {
      throw HttpProblemError.notFound();
    }
    response.statusCode = 200;
    response.setHeader('content-type', stored.head.contentType);
    response.setHeader('content-length', String(stored.head.size));
    response.setHeader(
      'content-disposition',
      claims.contentDisposition ?? 'inline',
    );
    await pipeline(stored.body, response);
  }

  private claimsOf(
    token: string | undefined,
    ...purposes: ServedLinkPurpose[]
  ): ServedLinkClaims {
    const claims =
      token === undefined || this.links === null
        ? null
        : this.links.verify(token);
    if (claims === null || !purposes.includes(claims.purpose)) {
      throw HttpProblemError.notFound();
    }
    return claims;
  }

  private static async read(
    request: IncomingMessage,
    size: number,
  ): Promise<Uint8Array> {
    const chunks: Buffer[] = [];
    let received = 0;
    for await (const chunk of request as AsyncIterable<Buffer>) {
      received += chunk.length;
      if (received > size) {
        throw HttpProblemError.payloadTooLarge();
      }
      chunks.push(chunk);
    }
    if (received !== size) {
      throw HttpProblemError.malformedBody();
    }
    return Buffer.concat(chunks);
  }
}
