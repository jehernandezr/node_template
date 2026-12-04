import type { IncomingMessage, ServerResponse } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppConfig } from '@platform/config';
import { InternalHeader } from '@platform/internal-api';
import { ClientAddress } from '../client-address.js';
import { HttpConfig } from '../http.config.js';
import { SecurityHeaders } from '../security-headers.js';

/** The part of the Express application whose `request` prototype every request inherits from. */
interface ExpressInstance {
  readonly request: object;
}

/**
 * Adjusts the Express application before it listens: `request.ip` from `ClientAddress` (`CloudFront-Viewer-Address`
 * or the socket, never `X-Forwarded-For`), no `x-powered-by`, no `x-amzn-lattice-identity` on any request (only the
 * Lattice target listener of `@platform/service` reads it, before this middleware runs), the security headers on
 * every response, including the
 * routes a library mounts on the adapter outside the Nest pipeline, CORS with `WEB_ORIGINS` and credentials, and
 * turns off the body parsers Nest registers by default. The body is read by `JsonBodyPolicyMiddleware` inside the
 * pipeline, after opening the request context: an Express parser runs before the Nest middlewares and its errors
 * would come out without `x-trace-id` or security headers. Reads the configuration from the application container
 * (`AppConfig` with `HttpConfig`), so `main.ts` creates it without arguments.
 *
 * It is structurally compatible with `HttpApplicationConfigurer` from `@platform/service/nest`;
 * it does not extend it so that `@platform/http` does not depend on `@platform/service`.
 */
export class HttpApplicationSetup {
  /** Nest does not register its parser if one with that name already exists; this one never applies to a request. */
  private static readonly NO_MEDIA_TYPE = (): boolean => false;

  /**
   * Applies the client address, the removal of the Lattice identity header, CORS, security headers and body parsers to
   * the application.
   * @param app Nest application.
   */
  configure(app: INestApplication): void {
    if (!HttpApplicationSetup.isExpress(app)) {
      throw new Error('HttpApplicationSetup only supports the Express adapter');
    }
    const settings = app.get(AppConfig).get(HttpConfig);
    app.set('trust proxy', false);
    const express: ExpressInstance = app.getHttpAdapter().getInstance();
    HttpApplicationSetup.resolveClientAddress(express);
    app.disable('x-powered-by');
    app.use(HttpApplicationSetup.dropLatticeIdentity);
    app.use(HttpApplicationSetup.securityHeaders);
    app.enableCors({ origin: [...settings.WEB_ORIGINS], credentials: true });
    app.useBodyParser('json', { type: HttpApplicationSetup.NO_MEDIA_TYPE });
    app.useBodyParser('urlencoded', {
      type: HttpApplicationSetup.NO_MEDIA_TYPE,
    });
  }

  private static resolveClientAddress(express: ExpressInstance): void {
    Object.defineProperty(express.request, 'ip', {
      configurable: true,
      enumerable: true,
      get(this: IncomingMessage): string {
        return ClientAddress.of(this);
      },
    });
  }

  private static dropLatticeIdentity(
    request: IncomingMessage,
    _response: ServerResponse,
    next: () => void,
  ): void {
    delete request.headers[InternalHeader.LatticeIdentity];
    next();
  }

  private static securityHeaders(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    for (const [name, value] of Object.entries(SecurityHeaders.forPath(path))) {
      response.setHeader(name, value);
    }
    next();
  }

  private static isExpress(
    app: INestApplication,
  ): app is NestExpressApplication {
    return app.getHttpAdapter().getType() === 'express';
  }
}
