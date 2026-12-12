import { Compensation, type RpcDefinition } from '@contracts/platform';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { RpcDescriptor } from './rpc-descriptor.ts';
import { RpcMetadata } from './rpc-metadata.ts';

/**
 * Resolves calls from their `defineRpc` descriptor and caches the
 * result per descriptor. The cache lives in the instance: two resolvers do not
 * share state.
 */
export class RpcResolver {
  private readonly resolved = new WeakMap<object, RpcDescriptor>();

  /**
   * Resolves a `defineRpc` descriptor into its schemas and metadata.
   * @param definition Call descriptor.
   * @returns The resolved descriptor.
   * @throws InternalApiError `InvalidCall` if the value is not a `defineRpc`
   *   descriptor (only an untyped caller can pass it) and
   *   `MissingCompensation` if it uses `Compensation.None` without a reason.
   */
  resolve(definition: RpcDefinition): RpcDescriptor {
    const cached = this.resolved.get(definition);
    if (cached !== undefined) {
      return cached;
    }
    if (!RpcResolver.isDefinition(definition)) {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidCall,
        'Expected a defineRpc descriptor',
      );
    }
    const descriptor = RpcResolver.describe(definition);
    this.resolved.set(definition, descriptor);
    return descriptor;
  }

  /**
   * Whether `value` has the shape of a `defineRpc` descriptor.
   * @param value Value to check.
   * @returns `true` for a descriptor.
   */
  static isDefinition(value: unknown): value is RpcDefinition {
    if (typeof value !== 'object' || value === null) {
      return false;
    }
    const candidate = value as Partial<RpcDefinition>;
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.idempotent === 'boolean' &&
      typeof candidate.input?.safeParse === 'function' &&
      typeof candidate.output?.safeParse === 'function'
    );
  }

  private static describe(definition: RpcDefinition): RpcDescriptor {
    if (
      definition.compensatedBy === Compensation.None &&
      !definition.compensationReason?.trim()
    ) {
      throw new InternalApiError(
        InternalApiErrorCode.MissingCompensation,
        `Call "${definition.id}" uses Compensation.None without a reason`,
      );
    }
    return Object.freeze({
      id: definition.id,
      input: definition.input,
      output: definition.output,
      metadata: new RpcMetadata(definition),
    });
  }
}
