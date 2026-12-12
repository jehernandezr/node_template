import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import type { InternalCaller } from './internal-caller.ts';
import { InternalRpcAuthenticator } from './internal-rpc-authenticator.ts';

/**
 * Authenticator that rejects every RPC. The module uses it when it does not receive
 * the `http` options: without a secret, the controller accepts nothing instead of
 * accepting everything.
 */
export class DenyAllInternalRpcAuthenticator extends InternalRpcAuthenticator {
  override authenticate(): Promise<InternalCaller> {
    return Promise.reject(
      new InternalApiError(
        InternalApiErrorCode.Unauthenticated,
        'The internal RPC is not authenticated',
      ),
    );
  }
}
