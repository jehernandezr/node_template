import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ActorGuards, type Actor } from '@platform/auth';
import {
  catchError,
  defer,
  from,
  mergeMap,
  of,
  throwError,
  type Observable,
} from 'rxjs';
import type { EndpointCall } from '../endpoint-call.ts';
import { HttpHeader } from '../http-header.enum.ts';
import { HttpProblemError } from '../http-problem.error.ts';
import { IdempotencyKeyPolicy } from '../idempotency-key-policy.enum.ts';
import {
  HttpIdempotencyDecisionKind,
  type HttpIdempotencyClaim,
} from '../idempotency/http-idempotency-decision.ts';
import {
  HttpIdempotencyGate,
  type HttpIdempotencyScope,
} from '../idempotency/http-idempotency-gate.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/**
 * Applies `Idempotency-Key` on the routes that declare `idempotencyKey`: replays a finished request, rejects a reused
 * or busy key, and stores the response of a successful run. A failed run frees the key so the client can retry.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly gate: HttpIdempotencyGate) {}

  /**
   * Runs the handler under the key's claim, or answers from the stored response.
   * @param context Execution context of the request.
   * @param next The handler of the route.
   * @returns The response of the handler or the replayed one.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<PipelineRequest>();
    const call = request[HttpRequestKey.Call];
    const policy = call?.options.idempotencyKey;
    if (
      call === undefined ||
      policy === undefined ||
      call.actor === undefined
    ) {
      return next.handle();
    }
    const key = HttpIdempotencyGate.keyOf(
      request.headers[HttpHeader.IdempotencyKey],
    );
    if (key === null) {
      if (policy === IdempotencyKeyPolicy.Required) {
        throw HttpProblemError.idempotencyKeyMissing();
      }
      return next.handle();
    }
    const scope = IdempotencyInterceptor.scopeOf(call, call.actor);
    return from(
      this.gate.claim(scope, key, request, call.options.timeoutMs),
    ).pipe(
      mergeMap((decision) =>
        decision.kind === HttpIdempotencyDecisionKind.Replay
          ? of(decision.response.body)
          : this.run(next, decision.claim),
      ),
    );
  }

  private run(
    next: CallHandler,
    claim: HttpIdempotencyClaim,
  ): Observable<unknown> {
    return next.handle().pipe(
      mergeMap((body: unknown) =>
        defer(async () => {
          await this.gate.complete(claim, { body: body ?? null });
          return body;
        }),
      ),
      catchError((error: unknown) =>
        from(this.gate.release(claim)).pipe(
          mergeMap(() => throwError(() => error)),
        ),
      ),
    );
  }

  private static scopeOf(
    call: EndpointCall,
    actor: Actor,
  ): HttpIdempotencyScope {
    if (ActorGuards.isUser(actor)) {
      return {
        routeId: call.route.id,
        actorId: actor.userId,
        tenantId: actor.tenantId,
      };
    }
    if (ActorGuards.isServiceAccount(actor)) {
      return {
        routeId: call.route.id,
        actorId: actor.serviceAccountId,
        tenantId: actor.tenantId,
      };
    }
    if (ActorGuards.isCustomer(actor)) {
      return {
        routeId: call.route.id,
        actorId: actor.customerId,
        tenantId: actor.tenantId,
      };
    }
    return { routeId: call.route.id, actorId: actor.name };
  }
}
