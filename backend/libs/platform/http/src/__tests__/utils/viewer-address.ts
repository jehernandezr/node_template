import { HttpHeader } from '../../http-header.enum.ts';

/** The `CloudFront-Viewer-Address` header CloudFront adds in front of a deployed service, for a test client. */
export class ViewerAddress {
  private static readonly PORT = 46_532;

  /**
   * Headers that make a request come from a client IP, as CloudFront declares it.
   * @param ip Client IP.
   * @returns The header, ready for `HttpTestClient`.
   */
  static headers(ip: string): Record<string, string> {
    return {
      [HttpHeader.CloudFrontViewerAddress]: `${ip}:${ViewerAddress.PORT}`,
    };
  }
}
