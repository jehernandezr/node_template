import type { ResourceOptions } from '../endpoint-options.ts';

/** Metadata that `@Resource` stores on the controller class. */
export interface ResourceMetadata {
  readonly name: string;
  readonly options: ResourceOptions;
}
