import type { CallMetadata } from './call-metadata.js';
import type { CallSchemas } from './call-schemas.js';

/** Call resolved from its `defineCall` descriptor. */
export interface CallDescriptor extends CallSchemas {
  readonly id: string;
  readonly metadata: CallMetadata;
}
