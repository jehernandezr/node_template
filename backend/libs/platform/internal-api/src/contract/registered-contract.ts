import type { CallDescriptor } from './call-descriptor.ts';
import type { CallMetadata } from './call-metadata.ts';
import type { CallSchemas } from './call-schemas.ts';

/** Registered call with its metadata and schemas. */
export interface RegisteredContract {
  readonly id: string;
  readonly metadata: CallMetadata;
  /** Input and output schemas. */
  readonly contract: CallSchemas;
  readonly descriptor: CallDescriptor;
}
