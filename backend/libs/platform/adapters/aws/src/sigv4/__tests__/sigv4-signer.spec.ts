import {
  InternalApiError,
  InternalApiErrorCode,
  type SignableRequest,
} from '@platform/internal-api';
import { FixedClock } from '@platform/kernel/test-utils';
import {
  CountingCredentialsProvider,
  StaticCredentialsProvider,
} from '../../__tests__/utils/index.ts';
import { SigV4Service } from '../sigv4-service.enum.ts';
import { SigV4Signer } from '../sigv4-signer.ts';
import type { AwsCredentialsProvider } from '../../aws-credentials-provider.ts';

const ACCESS_KEY_ID = 'test-access-key-id';
const SECRET_ACCESS_KEY = 'test-secret-access-key';
const BASE_URL = 'https://svc.internal.example.test';
const amzDateOf = (date: Date): string =>
  date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const PATH = '/internal/calls/billing.invoices.create.v1';

function request(overrides: Partial<SignableRequest> = {}): SignableRequest {
  return {
    method: 'POST',
    path: PATH,
    baseUrl: BASE_URL,
    body: { input: { amount: 1 } },
    headers: { 'x-tenant-id': 'tenant-1' },
    ...overrides,
  };
}

describe('SigV4Signer', () => {
  const clock = new FixedClock();

  function signerWith(
    credentials: AwsCredentialsProvider = new StaticCredentialsProvider({
      accessKeyId: ACCESS_KEY_ID,
      secretAccessKey: SECRET_ACCESS_KEY,
    }),
    service = SigV4Service.ExecuteApi,
  ): SigV4Signer {
    return new SigV4Signer(
      { region: 'us-east-1', service },
      credentials,
      clock,
    );
  }

  it('scopes the authorization to the access key, date, region and service', async () => {
    const headers = await signerWith().sign(request());

    expect(headers['authorization']).toMatch(
      new RegExp(
        `^AWS4-HMAC-SHA256 Credential=${ACCESS_KEY_ID}/${amzDateOf(clock.now()).slice(0, 8)}/us-east-1/execute-api/aws4_request`,
      ),
    );
  });

  it('leaves traceparent out of the signature, since the HTTP instrumentation replaces it after signing', async () => {
    const headers = await signerWith().sign(
      request({
        headers: {
          'x-tenant-id': 'tenant-1',
          traceparent:
            '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
        },
      }),
    );

    expect(headers['authorization']).toMatch(
      /SignedHeaders=[^,]*\bx-tenant-id\b/,
    );
    expect(headers['authorization']).not.toMatch(
      /SignedHeaders=[^,]*\btraceparent\b/,
    );
  });

  it('signs the host, x-amz-date and the request headers', async () => {
    const headers = await signerWith().sign(request());

    expect(headers['authorization']).toMatch(
      /SignedHeaders=[^,]*\bhost\b[^,]*/,
    );
    expect(headers['authorization']).toMatch(
      /SignedHeaders=[^,]*\bx-amz-date\b/,
    );
    expect(headers['authorization']).toMatch(
      /SignedHeaders=[^,]*\bx-tenant-id\b/,
    );
  });

  it('sends x-amz-date in the basic ISO 8601 form of the clock', async () => {
    const headers = await signerWith().sign(request());

    expect(headers['x-amz-date']).toBe(amzDateOf(clock.now()));
  });

  it('omits x-amz-security-token when the credentials have no session token', async () => {
    const headers = await signerWith().sign(request());

    expect(headers).not.toHaveProperty('x-amz-security-token');
  });

  it('sends x-amz-security-token when the credentials carry a session token', async () => {
    const headers = await signerWith(
      new StaticCredentialsProvider({
        accessKeyId: ACCESS_KEY_ID,
        secretAccessKey: SECRET_ACCESS_KEY,
        sessionToken: 'test-session-token',
      }),
    ).sign(request());

    expect(headers['x-amz-security-token']).toBe('test-session-token');
  });

  it('does not return the host or the headers of the request', async () => {
    const headers = await signerWith().sign(request());

    expect(headers).not.toHaveProperty('host');
    expect(headers).not.toHaveProperty('x-tenant-id');
  });

  it('rejects a request without baseUrl with InvalidConfiguration', async () => {
    await expect(
      signerWith().sign(request({ baseUrl: undefined })),
    ).rejects.toMatchObject({
      code: InternalApiErrorCode.InvalidConfiguration,
    });
    await expect(
      signerWith().sign(request({ baseUrl: undefined })),
    ).rejects.toBeInstanceOf(InternalApiError);
  });

  it('signs the host with its port', async () => {
    const withPort = await signerWith().sign(
      request({ baseUrl: 'https://svc.internal.example.test:8443' }),
    );
    const withoutPort = await signerWith().sign(request());

    expect(withPort['authorization']).not.toBe(withoutPort['authorization']);
  });

  it('changes the content hash and the authorization when the body changes', async () => {
    const original = await signerWith().sign(request());
    const altered = await signerWith().sign(
      request({ body: { input: { amount: 2 } } }),
    );

    expect(altered['x-amz-content-sha256']).not.toBe(
      original['x-amz-content-sha256'],
    );
    expect(altered['authorization']).not.toBe(original['authorization']);
  });

  it('resolves the credentials on every signature', async () => {
    const credentials = new CountingCredentialsProvider({
      accessKeyId: ACCESS_KEY_ID,
      secretAccessKey: SECRET_ACCESS_KEY,
    });
    const signer = signerWith(credentials);

    await signer.sign(request());
    await signer.sign(request());

    expect(credentials.resolutions).toBe(2);
  });

  it('scopes the authorization to lambda with SigV4Service.Lambda', async () => {
    const headers = await signerWith(undefined, SigV4Service.Lambda).sign(
      request(),
    );

    expect(headers['authorization']).toContain(
      '/us-east-1/lambda/aws4_request',
    );
  });

  it('signs for vpc-lattice-svcs with UNSIGNED-PAYLOAD among the signed headers', async () => {
    const headers = await signerWith(undefined, SigV4Service.VpcLattice).sign(
      request(),
    );

    expect(headers['authorization']).toContain(
      '/us-east-1/vpc-lattice-svcs/aws4_request',
    );
    expect(headers['authorization']).toMatch(
      /SignedHeaders=[^,]*\bx-amz-content-sha256\b/,
    );
    expect(headers['x-amz-content-sha256']).toBe('UNSIGNED-PAYLOAD');
  });

  it('leaves the body out of the vpc-lattice-svcs signature', async () => {
    const signer = signerWith(undefined, SigV4Service.VpcLattice);
    const original = await signer.sign(request());
    const altered = await signer.sign(
      request({ body: { input: { amount: 2 } } }),
    );

    expect(altered).toEqual(original);
  });

  it.each([SigV4Service.ExecuteApi, SigV4Service.Lambda])(
    'signs the body hash for %s',
    async (service) => {
      const headers = await signerWith(undefined, service).sign(request());

      expect(headers['x-amz-content-sha256']).toMatch(/^[0-9a-f]{64}$/);
    },
  );

  it('produces the captured signature for fixed inputs', async () => {
    const headers = await signerWith().sign(request());

    expect(headers).toEqual({
      authorization: `AWS4-HMAC-SHA256 Credential=test-access-key-id/${amzDateOf(clock.now()).slice(0, 8)}/us-east-1/execute-api/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-tenant-id, Signature=e26d0165e0ea2080d037c9bbc41fd07285226bd569544da3ee100ee318685cb0`,
      'x-amz-date': amzDateOf(clock.now()),
      'x-amz-content-sha256':
        'ab7f9035150e4b6a5b4d13f6e76e6f53f31090ad15ecd82798a659af2ebcb4b9',
    });
  });
});
