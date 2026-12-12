import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { RpcMeta } from './rpc-meta.ts';
import { InternalHeader } from './internal-header.enum.ts';

/** Reads from the HTTP headers of an incoming call the `RpcMeta` that the server hands to the router. */
export class RpcMetaReader {
  /**
   * Returns the headers with lowercase names and a single value per header: from an
   * array it takes the first and discards anything that is not text.
   * @param raw Raw headers.
   * @returns The normalized headers.
   */
  normalize(
    raw: Readonly<Record<string, string | string[] | undefined>>,
  ): NodeJS.Dict<string> {
    const normalized: NodeJS.Dict<string> = {};
    for (const [name, value] of Object.entries(raw)) {
      const single = Array.isArray(value) ? value[0] : value;
      if (typeof single === 'string') {
        normalized[name.toLowerCase()] = single;
      }
    }
    return normalized;
  }

  /**
   * Reads `idempotencyKey` from `x-idempotency-key` (required), `deadline` from `x-call-deadline` (a finite number,
   * required), and `traceparent`,
   * `tenantId` and `actorId` if present. It does not set `signal`.
   * @param headers Normalized headers.
   * @returns The RPC metadata.
   * @throws InternalApiError `InvalidRequest` if a required header is missing or a number is not finite.
   */
  read(headers: Readonly<NodeJS.Dict<string>>): RpcMeta {
    const traceparent = headers[InternalHeader.Traceparent];
    const tenantId = headers[InternalHeader.TenantId];
    const actorId = headers[InternalHeader.ActorId];
    return {
      idempotencyKey: RpcMetaReader.required(
        headers,
        InternalHeader.IdempotencyKey,
      ),
      deadline: RpcMetaReader.finite(headers, InternalHeader.Deadline),
      ...(traceparent !== undefined && { traceparent }),
      ...(tenantId !== undefined && { tenantId }),
      ...(actorId !== undefined && { actorId }),
    };
  }

  private static required(
    headers: Readonly<NodeJS.Dict<string>>,
    name: InternalHeader,
  ): string {
    const value = headers[name];
    if (value === undefined || value.trim() === '') {
      throw RpcMetaReader.malformed();
    }
    return value;
  }

  private static finite(
    headers: Readonly<NodeJS.Dict<string>>,
    name: InternalHeader,
  ): number {
    const value = Number(RpcMetaReader.required(headers, name));
    if (!Number.isFinite(value)) {
      throw RpcMetaReader.malformed();
    }
    return value;
  }

  /** The message does not say which header is missing or which value arrived. */
  private static malformed(): InternalApiError {
    return new InternalApiError(
      InternalApiErrorCode.InvalidRequest,
      'The internal RPC headers are malformed',
    );
  }
}
