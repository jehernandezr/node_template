import { FixedClock } from '@platform/kernel/test-utils';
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
import { FakeFunctionInvoker } from '@platform/internal-api/test-utils';
import { internalHttpConfigSchema } from '../internal-http.config.ts';
import { SignedInternalHttp } from '../signed-internal-http.ts';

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
  invoker: new FakeFunctionInvoker(),
};

describe('SignedInternalHttp', () => {
  it('signs with the shared HMAC secret and routes each service to its base URL', () => {
    const settings = new SignedInternalHttp().settings(
      configOf({
        INTERNAL_API_BASE_URLS: JSON.stringify({
          identity: 'http://identity.internal',
        }),
      }),
      { clock: new FixedClock() },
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
      { clock: new FixedClock() },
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
        { clock: new FixedClock() },
      ),
    ).toThrow(
      'Neither INTERNAL_API_BASE_URLS nor INTERNAL_API_FUNCTIONS has billing',
    );
  });

  it('invokes the functions of the callees that run on Lambda with the AWS invoker', () => {
    const settings = new SignedInternalHttp(['identity', 'tasks']).settings(
      configOf({
        INTERNAL_API_BASE_URLS: JSON.stringify({
          identity: 'http://identity.internal',
        }),
        INTERNAL_API_FUNCTIONS: JSON.stringify({ tasks: 'nt-dev-tasks-api' }),
      }),
      { clock: new FixedClock(), aws },
    );

    expect(settings.baseUrls).toEqual({ identity: 'http://identity.internal' });
    expect(settings.functions).toEqual({
      names: { tasks: 'nt-dev-tasks-api' },
      invoker: aws.invoker,
    });
  });

  it('refuses a callee with both a base URL and a function', () => {
    expect(() =>
      new SignedInternalHttp(['tasks']).settings(
        configOf({
          INTERNAL_API_BASE_URLS: JSON.stringify({
            tasks: 'http://tasks.internal',
          }),
          INTERNAL_API_FUNCTIONS: JSON.stringify({ tasks: 'nt-dev-tasks-api' }),
        }),
        { clock: new FixedClock(), aws },
      ),
    ).toThrow(
      'INTERNAL_API_BASE_URLS and INTERNAL_API_FUNCTIONS both have tasks',
    );
  });

  it('refuses functions without the AWS adapter that invokes them', () => {
    expect(() =>
      new SignedInternalHttp(['tasks']).settings(
        configOf({
          INTERNAL_API_FUNCTIONS: JSON.stringify({ tasks: 'nt-dev-tasks-api' }),
        }),
        { clock: new FixedClock() },
      ),
    ).toThrow(/AWS adapter/);
  });

  it('refuses SigV4 signing without AWS credentials', () => {
    const sigV4 = InternalApiSignerKind.SigV4;
    expect(() =>
      new SignedInternalHttp().settings(
        configOf({ INTERNAL_API_SIGNER: sigV4 }),
        { clock: new FixedClock() },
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
      clock: new FixedClock(),
      aws,
    });

    expect(settings.secret).toBeUndefined();
    expect(settings.signer).toBeInstanceOf(SigV4Signer);
    expect(settings.authenticator).toBeInstanceOf(LatticeIdentityAuthenticator);
    await expect(
      settings.authenticator?.authenticate({
        method: 'POST',
        path: '/internal/calls/identity.access.check.v1',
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
        { clock: new FixedClock(), aws },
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
        clock: new FixedClock(),
        aws,
      }),
    ).toThrow('INTERNAL_API_ROLE_PREFIX');
  });
});
