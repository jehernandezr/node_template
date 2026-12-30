import type { RpcDefinition } from '@contracts/platform';
import {
  context as otelContext,
  SpanKind,
  trace,
  type Context,
} from '@opentelemetry/api';
import {
  TraceContextCodec,
  type TraceContextRestorer,
  type Tracing,
} from '@platform/observability';
import { RpcOutcome } from '@platform/primitives';
import type { ContractRegistry } from '../contract/contract-registry.ts';
import type { RpcResolver } from '../contract/rpc-resolver.ts';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { RpcMeta } from '../transport/rpc-meta.ts';
import type { RpcDispatcher } from './rpc-dispatcher.ts';
import type { RpcHandler } from './rpc-handler.ts';
import { RpcRoute } from './rpc-route.ts';

/** Attributes of the server span of each RPC. */
export enum InternalApiSpanAttribute {
  /** RPC system (OpenTelemetry semantic conventions). */
  RpcSystem = 'rpc.system',
  /** RPC id. */
  RpcMethod = 'rpc.method',
  /** Service that made the RPC, when its identity was authenticated. */
  CallerService = 'platform.call.caller',
  /** `RpcOutcomeKind` of the RPC. */
  Outcome = 'platform.call.outcome',
}

/** Value of `rpc.system` for internal API calls. */
export enum InternalApiRpcSystem {
  Value = 'platform.internal-api',
}

/**
 * Server side of the internal API: table of calls with their handler.
 * It serves each RPC in a server span that continues the trace from
 * `RpcMeta.traceparent` (other platform services call it, so
 * its `traceparent` is trusted) and hands it to `RpcDispatcher`.
 */
export class InternalRouter {
  private readonly routes = new Map<string, RpcRoute>();
  private readonly undone = new Map<string, string[]>();

  constructor(
    private readonly resolver: RpcResolver,
    private readonly dispatcher: RpcDispatcher,
    private readonly tracing: Tracing,
    private readonly restorer: TraceContextRestorer,
  ) {}

  /**
   * Binds a handler to an RPC declared with `defineRpc`.
   * @param call Call contract.
   * @param handler Handler.
   * @throws InternalApiError `InvalidCall` for any other value and
   *   `DuplicateCall` if the RPC already has a handler.
   */
  register<S extends RpcDefinition>(call: S, handler: RpcHandler<S>): void {
    const descriptor = this.resolver.resolve(call);
    if (this.routes.has(descriptor.id)) {
      throw new InternalApiError(
        InternalApiErrorCode.DuplicateCall,
        `A handler for "${descriptor.id}" is already registered`,
      );
    }
    this.routes.set(descriptor.id, RpcRoute.bind(descriptor, handler));
    const compensation = descriptor.metadata.compensation();
    if (compensation !== null) {
      this.undone.set(compensation, [
        ...(this.undone.get(compensation) ?? []),
        descriptor.id,
      ]);
    }
  }

  /**
   * Checks that every registered call has a handler.
   * @param registry Contract registry.
   * @throws InternalApiError `MissingHandler` with every registry call that has no handler.
   */
  assertComplete(registry: ContractRegistry): void {
    const missing = registry
      .calls()
      .map((entry) => entry.id)
      .filter((id) => !this.routes.has(id));
    if (missing.length > 0) {
      throw new InternalApiError(
        InternalApiErrorCode.MissingHandler,
        `Missing handlers for: ${missing.join(', ')}`,
      );
    }
  }

  /**
   * Handles an RPC. Unknown call: `protocol-violation` `unknown-call`.
   * Otherwise, `dispatcher.dispatch` runs it inside a server span with the
   * attributes of `InternalApiSpanAttribute` (the caller service among them when `meta` has it), with the registered calls this one compensates.
   * @param callId RPC id.
   * @param rawInput Raw input.
   * @param meta Call metadata.
   * @returns The outcome.
   */
  handle(
    callId: string,
    rawInput: unknown,
    meta: RpcMeta,
  ): Promise<RpcOutcome<unknown>> {
    return otelContext.with(this.traceContext(meta.traceparent), () =>
      this.tracing.withSpan(
        callId,
        async (span) => {
          const route = this.routes.get(callId);
          const outcome =
            route === undefined
              ? RpcOutcome.protocolViolation(
                  InternalApiReason.UnknownCall,
                  InternalApiErrorCode.UnknownCall,
                )
              : await this.dispatcher.dispatch(
                  route,
                  rawInput,
                  meta,
                  this.undone.get(callId) ?? [],
                );
          span.setAttribute(InternalApiSpanAttribute.Outcome, outcome.kind);
          return outcome;
        },
        {
          kind: SpanKind.SERVER,
          attributes: {
            [InternalApiSpanAttribute.RpcSystem]: InternalApiRpcSystem.Value,
            [InternalApiSpanAttribute.RpcMethod]: callId,
            ...(meta.callerService === undefined
              ? {}
              : {
                  [InternalApiSpanAttribute.CallerService]: meta.callerService,
                }),
          },
        },
      ),
    );
  }

  /**
   * Returns the context an RPC runs in. If the transport already continued that
   * trace (there is an active span with the same traceId), the active one is kept.
   */
  private traceContext(traceparent: string | undefined): Context {
    const active = otelContext.active();
    const incoming = TraceContextCodec.parseTraceparent(traceparent);
    if (incoming === null) {
      return active;
    }
    if (trace.getSpanContext(active)?.traceId === incoming.traceId) {
      return active;
    }
    return this.restorer.contextFrom(traceparent, active);
  }
}
