import type { RpcMetadata } from './rpc-metadata.ts';
import type { RpcSchemas } from './rpc-schemas.ts';

/** Call resolved from its `defineRpc` descriptor. */
export interface RpcDescriptor extends RpcSchemas {
  readonly id: string;
  readonly metadata: RpcMetadata;
}
