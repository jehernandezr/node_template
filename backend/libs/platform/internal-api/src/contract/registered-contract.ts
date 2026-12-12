import type { RpcDescriptor } from './rpc-descriptor.ts';
import type { RpcMetadata } from './rpc-metadata.ts';
import type { RpcSchemas } from './rpc-schemas.ts';

/** Registered call with its metadata and schemas. */
export interface RegisteredContract {
  readonly id: string;
  readonly metadata: RpcMetadata;
  /** Input and output schemas. */
  readonly contract: RpcSchemas;
  readonly descriptor: RpcDescriptor;
}
