import type { CallDefinition } from '@contracts/platform';
import type { CallDescriptor } from '../contract/call-descriptor.js';
import type { CallHandler } from './call-handler.js';

/** Call with its handler and the business codes it can return. */
export class CallRoute {
  constructor(
    readonly descriptor: CallDescriptor,
    readonly handler: CallHandler,
    readonly allowedCodes: ReadonlySet<string>,
  ) {}

  /**
   * Binds an already resolved descriptor to the handler that serves it.
   * The router only hands the handler input parsed with `descriptor.input`, the schema of `S`.
   * @param descriptor Resolved descriptor.
   * @param handler Handler.
   * @returns The route.
   */
  static bind<S extends CallDefinition>(
    descriptor: CallDescriptor,
    handler: CallHandler<S>,
  ): CallRoute {
    return new CallRoute(
      descriptor,
      handler as CallHandler,
      descriptor.metadata.allowedErrorCodes(),
    );
  }
}
