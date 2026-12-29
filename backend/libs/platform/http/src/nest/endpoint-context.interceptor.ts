import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { AccessKind } from '@contracts/platform';
import { ActorGuards, type Actor } from '@platform/auth';
import { ActorType, RequestContextStore } from '@platform/observability';
import type { RequestContextInit } from '@platform/observability';
import { AppConfig } from '@platform/config';
import { Observable, throwError, map, timeout } from 'rxjs';
import { ClientChannel } from '../client-channel.enum.ts';
import type { EndpointCall } from '../endpoint-call.ts';
import { DeprecationHeaders } from '../deprecation-headers.ts';
import { ExpressHttpExchange } from './express-http-exchange.ts';
import { HttpConfig, type HttpSettings } from '../http.config.ts';
import { HttpHeader } from '../http-header.enum.ts';
import { HttpProblemError } from '../http-problem.error.ts';
import { HttpRouteRegistry } from '../http-route-registry.ts';
import { SessionCookieMode } from '../session-cookie-mode.enum.ts';
import type { HttpExchange } from '../http-exchange.ts';
import type { HttpResponseView } from '../http-response-view.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/**
 * Opens the route's `RequestContext` with the tenant and the actor, or, on a signed webhook route, with the top-level
 * `tenantId` of its verified body, as an internal RPC does with its input; applies the time cap, writes
 * `Api-Version` and the deprecation headers, and handles the web channel session cookie.
 */
@Injectable()
export class EndpointContextInterceptor implements NestInterceptor {
  constructor(
    private readonly store: RequestContextStore,
    private readonly registry: HttpRouteRegistry,
    private readonly appConfig: AppConfig,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<PipelineRequest>();
    const call = request[HttpRequestKey.Call];
    if (call === undefined) {
      return next.handle();
    }
    const exchange = new ExpressHttpExchange(
      request,
      http.getResponse<HttpResponseView>(),
    );
    const settings = this.appConfig.get(HttpConfig);
    const current = this.store.current();
    const init: RequestContextInit = {
      ...(current?.traceId !== undefined && { traceId: current.traceId }),
      ...(current?.externalTraceId !== undefined && {
        externalTraceId: current.externalTraceId,
      }),
      debugSampled: current?.debugSampled ?? false,
      ...EndpointContextInterceptor.actorFields(call.actor ?? null),
      ...EndpointContextInterceptor.signedTenant(call, request.body),
    };
    return new Observable<unknown>((subscriber) =>
      this.store.run(init, () =>
        this.pipeline(next, call, exchange, settings).subscribe(subscriber),
      ),
    );
  }

  private pipeline(
    next: CallHandler,
    call: EndpointCall,
    exchange: HttpExchange,
    settings: HttpSettings,
  ): Observable<unknown> {
    const limited =
      call.options.timeoutMs === undefined
        ? next.handle()
        : next.handle().pipe(
            timeout({
              first: call.options.timeoutMs,
              with: () => throwError(() => HttpProblemError.timeout()),
            }),
          );
    return limited.pipe(
      map((value: unknown) => this.decorate(value, call, exchange, settings)),
    );
  }

  private decorate(
    value: unknown,
    call: EndpointCall,
    exchange: HttpExchange,
    settings: HttpSettings,
  ): unknown {
    exchange.setHeader(HttpHeader.ApiVersion, call.apiVersion);
    if (call.route.deprecated !== undefined) {
      const replacement = call.route.deprecated.replacement;
      const replacementPath =
        replacement === undefined
          ? null
          : this.registry.pathOfRoute(replacement);
      for (const [name, headerValue] of Object.entries(
        DeprecationHeaders.forRoute(call.route, replacementPath),
      )) {
        exchange.setHeader(name, headerValue);
      }
    }
    if (exchange.client.channel !== ClientChannel.Web) {
      return value;
    }
    return this.handleSessionCookie(value, call, exchange, settings);
  }

  private handleSessionCookie(
    value: unknown,
    call: EndpointCall,
    exchange: HttpExchange,
    settings: HttpSettings,
  ): unknown {
    const mode = call.options.sessionCookie ?? SessionCookieMode.None;
    if (mode === SessionCookieMode.Clear) {
      exchange.clearSessionCookie();
      return value;
    }
    if (mode !== SessionCookieMode.Issue && mode !== SessionCookieMode.Rotate) {
      return value;
    }
    const token = EndpointContextInterceptor.sessionTokenOf(value);
    if (token === null) {
      return value;
    }
    exchange.setSessionCookie(token, settings.SESSION_IDLE_TTL);
    return Object.fromEntries(
      Object.entries(value as object).filter(([key]) => key !== 'sessionToken'),
    );
  }

  private static sessionTokenOf(value: unknown): string | null {
    if (
      typeof value !== 'object' ||
      value === null ||
      !('sessionToken' in value)
    ) {
      return null;
    }
    return typeof value.sessionToken === 'string' ? value.sessionToken : null;
  }

  private static signedTenant(
    call: EndpointCall,
    body: unknown,
  ): Pick<RequestContextInit, 'tenantId'> {
    if (
      call.route.access.kind !== AccessKind.Signed ||
      typeof body !== 'object' ||
      body === null ||
      !('tenantId' in body) ||
      typeof body.tenantId !== 'string'
    ) {
      return {};
    }
    return { tenantId: body.tenantId };
  }

  private static actorFields(
    actor: Actor | null,
  ): Omit<RequestContextInit, 'debugSampled' | 'traceId' | 'externalTraceId'> {
    if (actor === null) {
      return {};
    }
    if (ActorGuards.isUser(actor)) {
      return {
        tenantId: actor.tenantId,
        actorId: actor.userId,
        actorType: ActorType.User,
        userId: actor.userId,
        region: actor.region,
      };
    }
    if (ActorGuards.isServiceAccount(actor)) {
      return {
        tenantId: actor.tenantId,
        actorId: actor.serviceAccountId,
        actorType: ActorType.ServiceAccount,
      };
    }
    if (ActorGuards.isCustomer(actor)) {
      return {
        tenantId: actor.tenantId,
        actorId: actor.customerId,
        actorType: ActorType.Customer,
        region: actor.region,
      };
    }
    return { actorId: actor.name, actorType: ActorType.System };
  }
}
