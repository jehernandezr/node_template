import type { ApiGatewayHttpEvent } from './api-gateway-http-event.js';
import type { ApiGatewayHttpResponse } from './api-gateway-http-response.js';
import type { LatticeHttpEvent } from './lattice-http-event.js';
import type { LatticeHttpResponse } from './lattice-http-response.js';

/** What `lambda.ts` exports as `handler`: handles an HTTP API event, or a VPC Lattice event for an internal call. */
export interface LambdaHttpHandler {
  (event: ApiGatewayHttpEvent): Promise<ApiGatewayHttpResponse>;
  (event: LatticeHttpEvent): Promise<LatticeHttpResponse>;
}
