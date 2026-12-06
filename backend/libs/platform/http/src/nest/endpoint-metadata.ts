import type { RouteDefinition } from '@contracts/platform';
import type { EndpointOptions } from '../endpoint-options.ts';

/** Metadata that `@Endpoint` stores on the controller method. */
export interface EndpointMetadata {
  readonly route: RouteDefinition;
  readonly options: EndpointOptions;
}
