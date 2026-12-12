import type { RpcOutcome } from '@platform/primitives';

/** JSON body of the response, with HTTP status 200 whatever the result of the RPC. */
export interface InternalResponse {
  readonly outcome: RpcOutcome<unknown>;
}
