import type { RequestOptions } from 'node:http';
import type { Attributes } from '@opentelemetry/api';
import type { UndiciRequest } from '@opentelemetry/instrumentation-undici';
import {
  ATTR_URL_FULL,
  ATTR_URL_QUERY,
} from '@opentelemetry/semantic-conventions';

/**
 * Span attributes that replace the URLs the HTTP and `fetch` instrumentations record, so no span carries a query
 * string: a query can hold a token, a signature or personal data. The instrumentations merge these attributes over
 * their own, and an `undefined` value leaves the attribute out of the span.
 */
export class HttpSpanUrls {
  private static readonly QUERY_OR_FRAGMENT = /[?#]/;
  private static readonly DEFAULT_PORTS = new Set(['80', '443']);
  private static readonly DEFAULT_PROTOCOL = 'http:';
  private static readonly DEFAULT_HOST = 'localhost';
  private static readonly ROOT_PATH = '/';

  /**
   * A URL or path without its query string and fragment.
   * @param url Absolute URL or path.
   * @returns The text before the first `?` or `#`.
   */
  withoutQuery(url: string): string {
    return url.split(HttpSpanUrls.QUERY_OR_FRAGMENT, 1)[0] ?? '';
  }

  /**
   * Attributes for the span of a request the server receives: no `url.query`.
   * @returns The attributes to merge over those of the instrumentation.
   */
  incoming(): Attributes {
    return { [ATTR_URL_QUERY]: undefined };
  }

  /**
   * Attributes for the span of a request `node:http` sends: `url.full` without the query or credentials.
   * @param options Request options as the instrumentation parsed them.
   * @returns The attributes to merge over those of the instrumentation.
   */
  outgoing(options: RequestOptions): Attributes {
    const protocol = options.protocol ?? HttpSpanUrls.DEFAULT_PROTOCOL;
    const port =
      options.port === undefined || options.port === null
        ? ''
        : String(options.port);
    let host = options.hostname ?? options.host ?? HttpSpanUrls.DEFAULT_HOST;
    if (
      !host.includes(':') &&
      port !== '' &&
      !HttpSpanUrls.DEFAULT_PORTS.has(port)
    ) {
      host = `${host}:${port}`;
    }
    const path = this.withoutQuery(options.path ?? HttpSpanUrls.ROOT_PATH);
    return {
      [ATTR_URL_FULL]: `${protocol}//${host}${path}`,
      [ATTR_URL_QUERY]: undefined,
    };
  }

  /**
   * Attributes for the span of a request `fetch` sends: `url.full` without the query and no `url.query`.
   * @param request The request as undici describes it.
   * @returns The attributes to merge over those of the instrumentation.
   */
  fetch(request: Pick<UndiciRequest, 'origin' | 'path'>): Attributes {
    return {
      [ATTR_URL_FULL]: this.withoutQuery(`${request.origin}${request.path}`),
      [ATTR_URL_QUERY]: undefined,
    };
  }
}
