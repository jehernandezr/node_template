import type { InternalCaller } from './internal-caller.js';
import type { SignableRequest } from './signable-request.js';

/** Port that authenticates an incoming call from another service. */
export abstract class InternalCallAuthenticator {
  /**
   * Verifies the credential of an internal call and says who made it.
   * @param request Received request.
   * @returns The caller, with its service when the credential names one.
   * @throws InternalApiError `Unauthenticated` if the call is not valid.
   */
  abstract authenticate(request: SignableRequest): Promise<InternalCaller>;
}
