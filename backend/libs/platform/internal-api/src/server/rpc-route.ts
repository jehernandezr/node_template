import type { RpcDefinition } from '@contracts/platform';
import type { RpcDescriptor } from '../contract/rpc-descriptor.ts';
import type { RpcHandler } from './rpc-handler.ts';

/** Call with its handler and the business codes it can return. */
export class RpcRoute {
  constructor(
    readonly descriptor: RpcDescriptor,
    readonly handler: RpcHandler,
    readonly allowedCodes: ReadonlySet<string>,
  ) {}

  /**
   * Binds an already resolved descriptor to the handler that serves it.
   * The router only hands the handler input parsed with `descriptor.input`, the schema of `S`.
   * @param descriptor Resolved descriptor.
   * @param handler Handler.
   * @returns The route.
   */
  static bind<S extends RpcDefinition>(
    descriptor: RpcDescriptor,
    handler: RpcHandler<S>,
  ): RpcRoute {
    return new RpcRoute(
      descriptor,
      handler as RpcHandler,
      descriptor.metadata.allowedErrorCodes(),
    );
  }
}
