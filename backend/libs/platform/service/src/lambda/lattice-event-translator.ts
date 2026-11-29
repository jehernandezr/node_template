import { InternalApiRoute, InternalHeader } from '@platform/internal-api';
import type { ApiGatewayHttpEvent } from './api-gateway-http-event.js';
import type { ApiGatewayHttpResponse } from './api-gateway-http-response.js';
import type { LatticeHttpEvent } from './lattice-http-event.js';
import type { LatticeHttpResponse } from './lattice-http-response.js';

/**
 * Translates between VPC Lattice events and the API Gateway shape the loopback forwarder already serves. Lattice only
 * reaches a function for internal calls, so only paths under `/internal/operations/` are forwarded, read with their dot
 * segments resolved so `..` cannot climb out of them. The caller identity Lattice authenticated travels in
 * `x-amzn-lattice-identity`, as Lattice sends it to an IP target; a header of that name in the request itself is
 * dropped.
 */
export class LatticeEventTranslator {
  private static readonly NOT_FOUND = 404;
  private static readonly INTERNAL_PREFIX = `/${InternalApiRoute.BASE}/`;
  private static readonly PATH_BASE = 'http://lattice.invalid';

  /**
   * Whether an event comes from VPC Lattice rather than API Gateway.
   * @param event Lambda event.
   * @returns `true` for a Lattice event.
   */
  accepts(
    event: ApiGatewayHttpEvent | LatticeHttpEvent,
  ): event is LatticeHttpEvent {
    return (
      'path' in event &&
      'method' in event &&
      'serviceArn' in event.requestContext
    );
  }

  /**
   * Whether the event is an internal call this function may serve.
   * @param event Lattice event.
   * @returns `true` for a path under `/internal/operations/` once its dot segments are resolved.
   */
  isInternalCall(event: LatticeHttpEvent): boolean {
    return this.pathOf(event).startsWith(
      LatticeEventTranslator.INTERNAL_PREFIX,
    );
  }

  /**
   * The same request in the API Gateway shape, on its path with the dot segments resolved and with the caller identity
   * header built from the request context.
   * @param event Lattice event.
   * @returns The API Gateway event.
   */
  toApiGatewayEvent(event: LatticeHttpEvent): ApiGatewayHttpEvent {
    const identity = this.identityOf(event);
    return {
      version: event.version,
      rawPath: this.pathOf(event),
      rawQueryString: this.queryOf(event),
      headers: {
        ...this.headersOf(event),
        ...(identity === undefined
          ? {}
          : { [InternalHeader.LatticeIdentity]: identity }),
      },
      requestContext: { http: { method: event.method } },
      ...(event.body === undefined ? {} : { body: event.body }),
      ...(event.isBase64Encoded === undefined
        ? {}
        : { isBase64Encoded: event.isBase64Encoded }),
    };
  }

  /**
   * The loopback response in the shape Lattice expects. Internal calls set no cookies.
   * @param response Response of the loopback forwarder.
   * @returns The Lattice response.
   */
  toLatticeResponse(response: ApiGatewayHttpResponse): LatticeHttpResponse {
    return {
      statusCode: response.statusCode,
      headers: response.headers,
      body: response.body,
      isBase64Encoded: response.isBase64Encoded,
    };
  }

  /**
   * Answer to a Lattice event outside the internal API, which is never forwarded.
   * @returns A 404 response without a body.
   */
  notFound(): LatticeHttpResponse {
    return {
      statusCode: LatticeEventTranslator.NOT_FOUND,
      headers: {},
      body: '',
      isBase64Encoded: false,
    };
  }

  private pathOf(event: LatticeHttpEvent): string {
    return new URL(event.path, LatticeEventTranslator.PATH_BASE).pathname;
  }

  private headersOf(event: LatticeHttpEvent): Record<string, string> {
    const headers: Record<string, string> = {};
    for (const [name, values] of Object.entries(event.headers ?? {})) {
      const lower = name.toLowerCase();
      if (values !== undefined && lower !== InternalHeader.LatticeIdentity) {
        headers[lower] = values.join(',');
      }
    }
    return headers;
  }

  private queryOf(event: LatticeHttpEvent): string {
    const query = new URLSearchParams();
    for (const [name, values] of Object.entries(
      event.queryStringParameters ?? {},
    )) {
      for (const value of values ?? []) {
        query.append(name, value);
      }
    }
    return query.toString();
  }

  private identityOf(event: LatticeHttpEvent): string | undefined {
    const identity = event.requestContext.identity;
    if (identity?.principal === undefined) {
      return undefined;
    }
    return [
      ['Principal', identity.principal],
      ['PrincipalOrgID', identity.principalOrgID],
      ['SessionName', identity.sessionName],
      ['Type', identity.type],
    ]
      .filter((field): field is [string, string] => field[1] !== undefined)
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}
