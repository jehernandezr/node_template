import type {
  InternalInvocation,
  InternalResponse,
} from '@platform/internal-api';
import type { ApiGatewayHttpEvent } from './api-gateway-http-event.ts';
import type { ApiGatewayHttpResponse } from './api-gateway-http-response.ts';
import type { LatticeHttpEvent } from './lattice-http-event.ts';
import type { LatticeHttpResponse } from './lattice-http-response.ts';

/**
 * What `lambda.ts` exports as `handler`: handles an HTTP API event, a VPC Lattice event for an internal RPC, or an
 * internal RPC invoked directly.
 */
export interface LambdaHttpHandler {
  (event: ApiGatewayHttpEvent): Promise<ApiGatewayHttpResponse>;
  (event: LatticeHttpEvent): Promise<LatticeHttpResponse>;
  (event: InternalInvocation): Promise<InternalResponse>;
}
