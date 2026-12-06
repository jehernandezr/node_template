import { ConfigLoader } from '../../config-loader.ts';
import { ConfigValidationError } from '../../errors/config-validation.error.ts';
import { DeployEnvironment } from '../../enums/deploy-environment.enum.ts';
import { NodeEnv } from '../../enums/node-env.enum.ts';
import { ServiceConfig } from '../service.config.ts';

describe('ServiceConfig', () => {
  const load = (env: Readonly<Record<string, string | undefined>>) =>
    new ConfigLoader(env).loadSection(ServiceConfig);

  it('defaults NODE_ENV to development and DEPLOY_ENVIRONMENT to local', () => {
    const loaded = load({ SERVICE_NAME: 'orders' });

    expect(loaded.NODE_ENV).toBe(NodeEnv.Development);
    expect(loaded.DEPLOY_ENVIRONMENT).toBe(DeployEnvironment.Local);
  });

  it('requires DEPLOY_ENVIRONMENT in a built artifact, where NODE_ENV is production', () => {
    expect(() =>
      load({ SERVICE_NAME: 'orders', NODE_ENV: NodeEnv.Production }),
    ).toThrow(ConfigValidationError);
    expect(
      load({
        SERVICE_NAME: 'orders',
        NODE_ENV: NodeEnv.Production,
        DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
      }).DEPLOY_ENVIRONMENT,
    ).toBe(DeployEnvironment.Local);
  });

  it('requires SERVICE_NAME', () => {
    expect(() => load({})).toThrow(ConfigValidationError);
  });

  it('trims SERVICE_NAME', () => {
    expect(load({ SERVICE_NAME: '  orders  ' }).SERVICE_NAME).toBe('orders');
  });

  it('rejects a SERVICE_NAME that is only spaces', () => {
    expect(() => load({ SERVICE_NAME: '   ' })).toThrow(ConfigValidationError);
  });

  it('leaves SERVICE_VERSION optional', () => {
    expect(load({ SERVICE_NAME: 'orders' }).SERVICE_VERSION).toBeUndefined();
    expect(
      load({ SERVICE_NAME: 'orders', SERVICE_VERSION: '2.0.0' })
        .SERVICE_VERSION,
    ).toBe('2.0.0');
  });

  it.each([
    ['NODE_ENV', 'trace'],
    ['DEPLOY_ENVIRONMENT', 'qa'],
  ])('rejects an invalid %s', (key, value) => {
    expect(() => load({ SERVICE_NAME: 'orders', [key]: value })).toThrow(
      ConfigValidationError,
    );
  });
});
