import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { InternalCallAuthenticator } from '../internal-call-authenticator.ts';
import { DenyAllInternalCallAuthenticator } from '../deny-all-internal-call-authenticator.ts';

describe('DenyAllInternalCallAuthenticator', () => {
  it('rejects every call as unauthenticated', async () => {
    const authenticator: InternalCallAuthenticator =
      new DenyAllInternalCallAuthenticator();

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
