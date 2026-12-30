import { InternalHeader } from '@platform/internal-api';
import { ApiGatewayHeader } from './api-gateway-header.enum.ts';
import type { ApiGatewayHttpEvent } from './api-gateway-http-event.ts';
import { LatticeIdentityForwarding } from './lattice-identity-forwarding.enum.ts';

/** Methods without a body: an event with a body for them is not forwarded with a body. */
export enum ApiGatewayMethod {
  Get = 'GET',
  Head = 'HEAD',
}

/**
 * Translates an API Gateway event into a `fetch` request. The
 * `host` and `content-length` headers are removed because the outgoing HTTP
 * client sets them with the real destination. The `x-amzn-lattice-identity` header is removed too, unless the mapper
 * serves the Lattice entry: on an API Gateway or function URL event it can only come from the client.
 */
export class ApiGatewayRequestMapper {
  private static readonly BODYLESS_METHODS: readonly string[] = [
    ApiGatewayMethod.Get,
    ApiGatewayMethod.Head,
  ];

  private readonly dropped: readonly string[];

  /** @param identity Whether the Lattice identity header is dropped (public entries) or forwarded (Lattice entry). */
  constructor(
    identity: LatticeIdentityForwarding = LatticeIdentityForwarding.Drop,
  ) {
    this.dropped = [
      ApiGatewayHeader.Host,
      ApiGatewayHeader.ContentLength,
      ...(identity === LatticeIdentityForwarding.Drop
        ? [InternalHeader.LatticeIdentity]
        : []),
    ];
  }

  /**
   * Destination URL, headers and `fetch` init. Redirects are manual so
   * that the response reaches the client that called the function as is.
   * @param event API Gateway event.
   * @param baseUrl Loopback URL of the server.
   * @returns The URL and the request init.
   */
  toRequest(
    event: ApiGatewayHttpEvent,
    baseUrl: string,
  ): { url: string; init: RequestInit } {
    const method = event.requestContext.http.method;
    const body = this.bodyOf(event, method);
    return {
      url: this.urlOf(event, baseUrl),
      init: {
        method,
        headers: this.headersOf(event),
        redirect: 'manual',
        ...(body === null ? {} : { body }),
      },
    };
  }

  private urlOf(event: ApiGatewayHttpEvent, baseUrl: string): string {
    const query = event.rawQueryString === '' ? '' : `?${event.rawQueryString}`;
    return `${baseUrl.replace(/\/+$/, '')}${event.rawPath}${query}`;
  }

  private headersOf(event: ApiGatewayHttpEvent): Record<string, string> {
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(event.headers ?? {})) {
      if (value !== undefined && !this.dropped.includes(name.toLowerCase())) {
        headers[name] = value;
      }
    }
    if (event.cookies !== undefined && event.cookies.length > 0) {
      headers[ApiGatewayHeader.Cookie] = event.cookies.join('; ');
    }
    return headers;
  }

  private bodyOf(
    event: ApiGatewayHttpEvent,
    method: string,
  ): string | Buffer | null {
    if (
      ApiGatewayRequestMapper.BODYLESS_METHODS.includes(method) ||
      event.body === undefined ||
      event.body === ''
    ) {
      return null;
    }
    return event.isBase64Encoded === true
      ? Buffer.from(event.body, 'base64')
      : event.body;
  }
}
