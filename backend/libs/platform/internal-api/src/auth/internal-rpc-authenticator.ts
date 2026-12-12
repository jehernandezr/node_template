import type { InternalCaller } from './internal-caller.ts';
import type { SignableRequest } from './signable-request.ts';

/** Port that authenticates an incoming call from another service. */
export abstract class InternalRpcAuthenticator {
  /**
   * Verifies the credential of an internal RPC and says who made it.
   * @param request Received request.
   * @returns The caller, with its service when the credential names one.
   * @throws InternalApiError `Unauthenticated` if the RPC is not valid.
   */
  abstract authenticate(request: SignableRequest): Promise<InternalCaller>;
}
