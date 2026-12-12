import { InternalHandlerMetadata } from './internal-handler.metadata.ts';

/**
 * Declares that a provider method handles an RPC. The method
 * receives the already parsed input and the `RpcMeta`, and returns a `HandlerResult`.
 * `InternalHandlerExplorer` discovers it and registers it in the router.
 */
export const InternalHandler = InternalHandlerMetadata.decorator;
