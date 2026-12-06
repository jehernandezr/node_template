import type { CallDescriptor } from './call-descriptor.js';
import type { CallMetadata } from './call-metadata.js';
import type { CallSchemas } from './call-schemas.js';

/** Registered call with its metadata and schemas. */
export interface RegisteredContract {
  readonly id: string;
  readonly metadata: CallMetadata;
  /** Input and output schemas. */
  readonly contract: CallSchemas;
  readonly descriptor: CallDescriptor;
}
