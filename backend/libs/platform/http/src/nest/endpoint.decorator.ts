import {
  applyDecorators,
  HttpCode,
  RequestMapping,
  RequestMethod,
  SetMetadata,
} from '@nestjs/common';
import {
  AccessKind,
  HttpMethod,
  type RouteDefinition,
} from '@contracts/platform';
import type { EndpointOptions } from '../endpoint-options.ts';
import { SessionCookieMode } from '../session-cookie-mode.enum.ts';
import type { EndpointMetadata } from './endpoint-metadata.ts';
import { HttpMetadataKey } from './http-metadata-key.enum.ts';

/** Writes the `@Endpoint` metadata. */
export class EndpointDecorator {
  private static readonly METHODS: Readonly<Record<HttpMethod, RequestMethod>> =
    {
      [HttpMethod.Get]: RequestMethod.GET,
      [HttpMethod.Post]: RequestMethod.POST,
      [HttpMethod.Put]: RequestMethod.PUT,
      [HttpMethod.Patch]: RequestMethod.PATCH,
      [HttpMethod.Delete]: RequestMethod.DELETE,
    };

  /**
   * Converts the contract's `{param}` to Express `:param`.
   * @param path Contract path.
   * @returns The Express path.
   */
  static expressPath(path: string): string {
    return path.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, ':$1');
  }

  /**
   * Registers the contract method and path, the success code and the route metadata.
   * @param route Route definition.
   * @param options Tier and access options.
   * @returns The decorator.
   * @throws Error if a public or customer route declares `auth`: detected when the class loads.
   */
  static apply(
    route: RouteDefinition,
    options: EndpointOptions = {},
  ): MethodDecorator {
    if (
      route.access.kind !== AccessKind.Authenticated &&
      options.auth !== undefined
    ) {
      throw new Error(
        `Route ${route.id} with ${route.access.kind} access cannot declare auth in @Endpoint`,
      );
    }
    EndpointDecorator.assertIdempotency(route, options);
    const metadata: EndpointMetadata = { route, options };
    return applyDecorators(
      RequestMapping({
        path: EndpointDecorator.expressPath(route.path),
        method: EndpointDecorator.METHODS[route.method],
      }),
      HttpCode(route.successStatus),
      SetMetadata(HttpMetadataKey.Endpoint, metadata),
    );
  }

  private static assertIdempotency(
    route: RouteDefinition,
    options: EndpointOptions,
  ): void {
    if (options.idempotencyKey === undefined) {
      return;
    }
    if (route.events !== null) {
      throw new Error(
        `Route ${route.id} cannot declare idempotencyKey: a stored response cannot replay its event stream`,
      );
    }
    if (
      route.access.kind === AccessKind.Public ||
      route.access.kind === AccessKind.Signed
    ) {
      throw new Error(
        `Route ${route.id} with ${route.access.kind} access cannot declare idempotencyKey: a key needs an actor to scope it`,
      );
    }
    if (route.method === HttpMethod.Get) {
      throw new Error(
        `GET route ${route.id} cannot declare idempotencyKey: it changes no data`,
      );
    }
    if (
      options.sessionCookie !== undefined &&
      options.sessionCookie !== SessionCookieMode.None
    ) {
      throw new Error(
        `Route ${route.id} cannot declare idempotencyKey with a session cookie: the stored response would hold the token`,
      );
    }
  }
}

/** `@Endpoint(route, opts?)` decorator for controller methods. */
export const Endpoint = EndpointDecorator.apply;
