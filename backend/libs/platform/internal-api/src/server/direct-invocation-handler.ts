import { RpcOutcome } from '@platform/primitives';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { InternalInvocation } from '../transport/internal-invocation.ts';
import { InternalInvocationProtocol } from '../transport/internal-invocation-protocol.enum.ts';
import type { InternalResponse } from '../transport/internal-response.ts';
import type { RpcMeta } from '../transport/rpc-meta.ts';
import type { RpcMetaReader } from '../transport/rpc-meta-reader.ts';
import type { InternalRouter } from './internal-router.ts';
import { PublicOutcome } from './public-outcome.ts';

/**
 * Serving edge of an internal RPC that arrives by direct function invocation (`LambdaTransport`). The platform
 * authorized the caller before the function ran, through its permission to invoke the function, so the event carries
 * no signature and no caller identity.
 */
export class DirectInvocationHandler {
  constructor(
    private readonly router: InternalRouter,
    private readonly metaReader: RpcMetaReader,
  ) {}

  /**
   * Whether `event` is an `InternalInvocation`: an object whose `protocol` is an `InternalInvocationProtocol`. Any other
   * event of the function, such as one from a load balancer, is not.
   * @param event Event the function received.
   * @returns `true` for an internal invocation.
   */
  static accepts(event: unknown): event is InternalInvocation {
    return (
      typeof event === 'object' &&
      event !== null &&
      'protocol' in event &&
      event.protocol === InternalInvocationProtocol.V1
    );
  }

  /**
   * Reads the `RpcMeta` from the event headers with `metaReader`, hands the RPC to `router.handle` and returns
   * `{ outcome }` through `PublicOutcome.of`. A `callId` that is not text, headers that are not an object, or headers
   * that `metaReader.read` rejects give `protocol-violation` `invalid-request` without reaching the router.
   * @param invocation Accepted event.
   * @returns The response of the function.
   */
  async handle(invocation: InternalInvocation): Promise<InternalResponse> {
    const meta = this.metaOf(invocation);
    if (meta === null) {
      return {
        outcome: RpcOutcome.protocolViolation(InternalApiReason.InvalidRequest),
      };
    }
    const outcome = await this.router.handle(
      invocation.callId,
      invocation.input,
      meta,
    );
    return { outcome: PublicOutcome.of(outcome) };
  }

  private metaOf(invocation: InternalInvocation): RpcMeta | null {
    const headers: unknown = invocation.headers;
    if (
      typeof invocation.callId !== 'string' ||
      typeof headers !== 'object' ||
      headers === null ||
      Array.isArray(headers)
    ) {
      return null;
    }
    try {
      return this.metaReader.read(
        this.metaReader.normalize(headers as Record<string, string>),
      );
    } catch (error) {
      if (
        error instanceof InternalApiError &&
        error.code === InternalApiErrorCode.InvalidRequest
      ) {
        return null;
      }
      throw error;
    }
  }
}
