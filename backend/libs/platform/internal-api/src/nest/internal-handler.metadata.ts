import { SetMetadata } from '@nestjs/common';
import type { CallDefinition } from '@contracts/platform';

/** Metadata of `@InternalHandler`: which call a method handles. */
export class InternalHandlerMetadata {
  static readonly KEY = Symbol.for('platform.internal-api.handler');

  /**
   * Marks a method as the handler of `call`.
   * @param call Call contract.
   * @returns The decorator.
   */
  static decorator(call: CallDefinition): MethodDecorator {
    return SetMetadata(InternalHandlerMetadata.KEY, call);
  }

  /**
   * Returns the call `method` handles, or `null` if it has no `@InternalHandler`.
   * @param method Method to read.
   * @returns The call, or `null`.
   */
  static read(method: unknown): CallDefinition | null {
    if (typeof method !== 'function') {
      return null;
    }
    return (
      (Reflect.getMetadata(InternalHandlerMetadata.KEY, method) as
        CallDefinition | undefined) ?? null
    );
  }
}
