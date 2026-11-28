import { SystemClock } from '@platform/kernel';
import {
  RegistryAppConfig,
  ConfigLoader,
  ConfigRegistry,
} from '@platform/config';
import { SigV4Signer } from '@platform/adapters-aws';
import { StaticCredentialsProvider } from '@platform/adapters-aws/test-utils';
import {
  InternalApiAuthKind,
  InternalApiSignerKind,
  LatticeIdentityAuthenticator,
} from '@platform/internal-api';
import { internalHttpConfigSchema } from '../internal-http.config.js';
import { SignedInternalHttp } from '../signed-internal-http.js';

const SHARED = 'a'.repeat(40);

const configWithout = (env: Record<string, string>) => {
  const loader = new ConfigLoader(env);
  const registry = new ConfigRegistry();
  registry.setRoot(loader.load(internalHttpConfigSchema));
  return new RegistryAppConfig(loader, registry);
};

const configOf = (env: Record<string, string>) =>
  configWithout({ INTERNAL_API_SHARED_SECRET: SHARED, ...env });

const LATTICE = {
  INTERNAL_API_AUTH: InternalApiAuthKind.Iam,
  INTERNAL_API_SIGNER: InternalApiSignerKind.SigV4,
  INTERNAL_API_SIGV4_SERVICE: 'vpc-lattice-svcs',
  INTERNAL_API_ROLE_PREFIX: 'nt-dev',
  INTERNAL_API_CALLERS: 'tasks,reports',
};

const aws = {
  credentials: new StaticCredentialsProvider({
    accessKeyId: 'test-access-key-id',
    secretAccessKey: 'test-secret-access-key',
  }),
  region: 'us-east-1',
};

describe('SignedInternalHttp', () => {
  it('signs with the shared HMAC secret and routes each service to its base URL', () => {
    const settings = new SignedInternalHttp().settings(
      configOf({
        INTERNAL_API_BASE_URLS: JSON.stringify({
          identity: 'http://identity.internal',
        }),
      }),
      { clock: new SystemClock() },
    );

    expect(settings).toEqual({
      baseUrls: { identity: 'http://identity.internal' },
      secret: SHARED,
    });
  });

  it('accepts the previous secret on incoming calls while a rotation reaches every service', () => {
    const previous = 'b'.repeat(40);

    const settings = new SignedInternalHttp().settings(
      configOf({ INTERNAL_API_SHARED_SECRET_PREVIOUS: previous }),
      { clock: new SystemClock() },
    );

    expect(settings).toEqual({
      baseUrls: {},
      secret: SHARED,
      previousSecret: previous,
    });
  });

  it('refuses to start without the base URL of a service it calls', () => {
    expect(() =>
      new SignedInternalHttp(['identity', 'billing']).settings(
        configOf({
          INTERNAL_API_BASE_URLS: JSON.stringify({
            identity: 'http://identity.internal',
          }),
        }),
        { clock: new SystemClock() },
      ),
    ).toThrow('INTERNAL_API_BASE_URLS does not have the URL of billing');
  });

  it('refuses SigV4 signing without AWS credentials', () => {
    const sigV4 = InternalApiSignerKind.SigV4;
    expect(() =>
      new SignedInternalHttp().settings(
        configOf({ INTERNAL_API_SIGNER: sigV4 }),
        { clock: new SystemClock() },
      ),
    ).toThrow(/SigV4|sigv4/);
  });

  it('rejects base URLs that are not a JSON map of URLs', () => {
    expect(
      internalHttpConfigSchema.safeParse({
        INTERNAL_API_SHARED_SECRET: SHARED,
        INTERNAL_API_BASE_URLS: '{"identity":"not a url"}',
      }).success,
    ).toBe(false);
  });

  it('authenticates by the Lattice caller identity and signs with SigV4 without the shared secret', async () => {
    const settings = new SignedInternalHttp().settings(configWithout(LATTICE), {
      clock: new SystemClock(),
      aws,
    });

    expect(settings.secret).toBeUndefined();
    expect(settings.signer).toBeInstanceOf(SigV4Signer);
    expect(settings.authenticator).toBeInstanceOf(LatticeIdentityAuthenticator);
    await expect(
      settings.authenticator?.authenticate({
        method: 'POST',
        path: '/internal/operations/identity.access.check.v1',
        body: {},
        headers: {
          'x-amzn-lattice-identity':
            'Principal=arn:aws:sts::123456789012:assumed-role/nt-dev-reports-api-task/s1',
        },
      }),
    ).resolves.toEqual({ service: 'reports' });
  });

  it('refuses to start with HMAC authentication and no shared secret', () => {
    expect(() =>
      new SignedInternalHttp().settings(
        configWithout({
          ...LATTICE,
          INTERNAL_API_AUTH: InternalApiAuthKind.Hmac,
        }),
        { clock: new SystemClock(), aws },
      ),
    ).toThrow('INTERNAL_API_SHARED_SECRET is required');
  });

  it('refuses to start with IAM authentication and no role prefix', () => {
    const withoutPrefix = Object.fromEntries(
      Object.entries(LATTICE).filter(
        ([name]) => name !== 'INTERNAL_API_ROLE_PREFIX',
      ),
    );

    expect(() =>
      new SignedInternalHttp().settings(configWithout(withoutPrefix), {
        clock: new SystemClock(),
        aws,
      }),
    ).toThrow('INTERNAL_API_ROLE_PREFIX');
  });
});
