import { isIP } from 'node:net';
import { HttpHeader } from './http-header.enum.ts';

/** What `ClientAddress` reads of a request: its headers and the address of its socket. */
export interface ClientAddressSource {
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly socket?: { readonly remoteAddress?: string };
}

/**
 * Client IP of a request. Behind CloudFront it is the IP of `CloudFront-Viewer-Address`, which CloudFront writes
 * as `<ip>:<port>`; any other request gets the address of its socket. `X-Forwarded-For` is never read, because a
 * client writes it as it pleases.
 */
export class ClientAddress {
  /**
   * Resolves the client IP of a request.
   * @param request Headers and socket of the request.
   * @returns The IP, or an empty string when the server does not know it.
   */
  static of(request: ClientAddressSource): string {
    return (
      ClientAddress.viewerAddress(
        request.headers[HttpHeader.CloudFrontViewerAddress],
      ) ??
      request.socket?.remoteAddress ??
      ''
    );
  }

  private static viewerAddress(
    header: string | string[] | undefined,
  ): string | undefined {
    if (typeof header !== 'string') {
      return undefined;
    }
    const separator = header.lastIndexOf(':');
    const ip = separator < 0 ? '' : header.slice(0, separator).toLowerCase();
    return isIP(ip) === 0 ? undefined : ip;
  }
}
