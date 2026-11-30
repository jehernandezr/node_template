import { SecretsManagerSecretSource } from '@platform/adapters-aws';
import { LocalStackSecretsServer } from '@platform/adapters-aws/test-utils';
import type { ConfigEnv } from '@platform/config';
import { HttpApplicationSetup } from '@platform/http/nest';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { CallOutcomeKind } from '@platform/primitives';
import { LambdaBootstrap, ServiceBootstrap } from '@platform/service/nest';
import { IdentityErrorCode, IdentityOperation } from '@contracts/identity';
import { InternalHeader } from '@platform/internal-api';
import {
  ApiGatewayEventBuilder,
  ClosingApplicationFactory,
  LatticeEventBuilder,
} from '@platform/service/test-utils';
import { identityService } from '../identity.service.js';
import { IdentityTestApp } from './utils/index.js';

const runtime = new ContainerRuntime(process.env);

const SECRET_VARIABLES = [
  'IDENTITY_SIGNING_KEYS',
  'IDENTITY_EMAIL_PEPPER',
  'IDENTITY_TOKEN_PEPPER',
  'IDENTITY_API_KEY_PEPPER',
  'IDENTITY_DEVICE_ID_KEY',
  'IDENTITY_DATA_KEY',
  'INTERNAL_API_SHARED_SECRET',
] as const;

runtime.describeIfAvailable('identity on Lambda', () => {
  jest.setTimeout(240_000);

  const app = new IdentityTestApp();
  const secrets = new LocalStackSecretsServer();
  const applications = new ClosingApplicationFactory();

  beforeAll(async () => {
    await app.start();
    await secrets.start();
  });

  afterAll(async () => {
    await applications.closeAll();
    await secrets.stop();
    await app.stop();
  });

  let environment: Promise<ConfigEnv> | undefined;
  const lambdaEnvironment = (): Promise<ConfigEnv> =>
    (environment ??= secretBackedEnvironment());

  const secretBackedEnvironment = async (): Promise<ConfigEnv> => {
    const env: Record<string, string | undefined> = { ...app.env() };
    const map: Record<string, string> = {};
    for (const variable of SECRET_VARIABLES) {
      map[variable] = await secrets.create(
        `identity/${variable.toLowerCase()}`,
        String(env[variable]),
      );
      delete env[variable];
    }
    return { ...env, SECRETS_MAP: JSON.stringify(map) };
  };

  it('starts from SECRETS_MAP and signs with the keys of its secret', async () => {
    const signingKeys = JSON.parse(
      String(app.env()['IDENTITY_SIGNING_KEYS']),
    ) as readonly { readonly kid: string }[];
    const handler = LambdaBootstrap.http(identityService, {
      env: await lambdaEnvironment(),
      applications,
      secrets: new SecretsManagerSecretSource(secrets.client()),
      http: { configurer: new HttpApplicationSetup() },
    });

    const response = await handler(
      ApiGatewayEventBuilder.aRequest('GET', '/v1/auth/jwks').build(),
    );

    expect(response.statusCode).toBe(200);
    expect(
      (JSON.parse(response.body) as { keys: { kid: string }[] }).keys.map(
        (key) => key.kid,
      ),
    ).toEqual(signingKeys.map((key) => key.kid));
  });

  describe('with VPC Lattice events', () => {
    const internalCall = (roleName: string) =>
      LatticeEventBuilder.anInternalCall(IdentityOperation.GetUserProfile)
        .fromRole(roleName)
        .withHeaders({
          'content-type': ['application/json'],
          [InternalHeader.IdempotencyKey]: ['lattice-call-1'],
          [InternalHeader.Deadline]: [String(Date.now() + 60_000)],
        })
        .withBody(
          JSON.stringify({
            input: { userId: new SequentialIdGenerator().next().toString() },
          }),
        )
        .build();

    const forgedHeaders = (): Record<string, string> => ({
      'content-type': 'application/json',
      [InternalHeader.IdempotencyKey]: 'forged-call-1',
      [InternalHeader.Deadline]: String(Date.now() + 60_000),
      [InternalHeader.LatticeIdentity]:
        'Principal=arn:aws:iam::123456789012:assumed-role/nt-test-tasks-api-task/session-1; Type=AWS_IAM',
    });

    const forgedBody = (): string =>
      JSON.stringify({
        input: { userId: new SequentialIdGenerator().next().toString() },
      });

    const latticeHandler = async () =>
      LambdaBootstrap.http(identityService, {
        env: {
          ...(await lambdaEnvironment()),
          INTERNAL_API_AUTH: 'iam',
          INTERNAL_API_ROLE_PREFIX: 'nt-test',
          INTERNAL_API_CALLERS: 'tasks',
        },
        applications,
        secrets: new SecretsManagerSecretSource(secrets.client()),
        http: { configurer: new HttpApplicationSetup() },
      });

    it('routes an internal call of a caller role to the internal API controller', async () => {
      const handler = await latticeHandler();

      const response = await handler(internalCall('nt-test-tasks-api-task'));

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body)).toMatchObject({
        outcome: {
          kind: CallOutcomeKind.BusinessError,
          code: IdentityErrorCode.UserNotFound,
        },
      });
    });

    it('rejects an internal call from a role that is not a caller', async () => {
      const handler = await latticeHandler();

      const response = await handler(internalCall('nt-test-billing-api-task'));

      expect(response.statusCode).toBe(401);
    });

    it.each([
      ['an API Gateway event', ApiGatewayEventBuilder.aRequest],
      ['a function URL event', ApiGatewayEventBuilder.aFunctionUrlRequest],
    ])(
      'answers 401 to %s that carries a caller identity',
      async (_entry, aRequest) => {
        const handler = await latticeHandler();

        const response = await handler(
          aRequest(
            'POST',
            `/internal/operations/${IdentityOperation.GetUserProfile}`,
          )
            .withHeaders(forgedHeaders())
            .withBody(forgedBody())
            .build(),
        );

        expect(response.statusCode).toBe(401);
      },
    );

    describe('on Fargate', () => {
      const started = async () => {
        const running = await ServiceBootstrap.http(identityService, {
          env: {
            ...app.env(),
            INTERNAL_API_AUTH: 'iam',
            INTERNAL_API_ROLE_PREFIX: 'nt-test',
            INTERNAL_API_CALLERS: 'tasks',
          },
          applications,
          termination: null,
          http: {
            port: 0,
            host: '127.0.0.1',
            latticePort: 0,
            configurer: new HttpApplicationSetup(),
          },
        });
        return {
          public: running.address,
          lattice: running.latticeAddress,
        };
      };
      const call = (address: { host: string; port: number } | undefined) =>
        fetch(
          `http://${address?.host}:${address?.port}/internal/operations/${IdentityOperation.GetUserProfile}`,
          { method: 'POST', headers: forgedHeaders(), body: forgedBody() },
        );

      it('answers 401 to a request on the public port that carries a caller identity', async () => {
        const addresses = await started();

        const response = await call(addresses.public);

        expect(response.status).toBe(401);
      });

      it('serves the caller identity of a request on the Lattice target port', async () => {
        const addresses = await started();

        const response = await call(addresses.lattice);

        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toMatchObject({
          outcome: {
            kind: CallOutcomeKind.BusinessError,
            code: IdentityErrorCode.UserNotFound,
          },
        });
      });
    });
  });
});
