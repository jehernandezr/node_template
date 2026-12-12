import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { InternalRpcAuthenticator } from '../internal-rpc-authenticator.ts';
import { DenyAllInternalRpcAuthenticator } from '../deny-all-internal-rpc-authenticator.ts';

describe('DenyAllInternalRpcAuthenticator', () => {
  it('rejects every RPC as unauthenticated', async () => {
    const authenticator: InternalRpcAuthenticator =
      new DenyAllInternalRpcAuthenticator();

    await expect(
      authenticator.authenticate({
        method: 'POST',
        path: '/internal/calls/billing.invoices.create.v1',
        body: {},
        headers: {},
      }),
    ).rejects.toMatchObject({ code: InternalApiErrorCode.Unauthenticated });
  });
});
