import type { CallMetadata } from './call-metadata.ts';
import type { CallSchemas } from './call-schemas.ts';

/** Call resolved from its `defineCall` descriptor. */
export interface CallDescriptor extends CallSchemas {
  readonly id: string;
  readonly metadata: CallMetadata;
}
