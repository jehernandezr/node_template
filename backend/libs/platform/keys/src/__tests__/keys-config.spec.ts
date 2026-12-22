import { DeployEnvironment } from '@platform/config';
import { z } from 'zod';
import { KeysConfig } from '../keys-config.ts';

describe('KeysConfig', () => {
  const schema = z
    .object({
      DEPLOY_ENVIRONMENT: z.enum(DeployEnvironment),
      ...KeysConfig.shape,
    })
    .superRefine((config, ctx) => {
      KeysConfig.check(config.DEPLOY_ENVIRONMENT, config, ctx);
    });
  const arn = 'arn:aws:kms:us-east-1:000000000000:key/data';
  const rootKey = 'r'.repeat(32);

  const issues = (values: Record<string, string>) => {
    const result = schema.safeParse(values);
    return result.success
      ? []
      : result.error.issues.map((issue) => issue.path.join('.'));
  };

  it.each([
    [DeployEnvironment.Local, { KEYS_LOCAL_ROOT_KEY: rootKey }],
    [DeployEnvironment.Local, { KEYS_DATA_KEY_ARN: arn }],
    [DeployEnvironment.Prod, { KEYS_DATA_KEY_ARN: arn }],
  ])('accepts %s with %o', (environment, values) => {
    expect(issues({ DEPLOY_ENVIRONMENT: environment, ...values })).toEqual([]);
  });

  it.each([
    [DeployEnvironment.Local, {}, ['KEYS_LOCAL_ROOT_KEY']],
    [DeployEnvironment.Dev, {}, ['KEYS_DATA_KEY_ARN']],
    [
      DeployEnvironment.Prod,
      { KEYS_DATA_KEY_ARN: arn, KEYS_LOCAL_ROOT_KEY: rootKey },
      ['KEYS_LOCAL_ROOT_KEY'],
    ],
    [
      DeployEnvironment.Staging,
      { KEYS_DATA_KEY_ARN: 'key/data' },
      ['KEYS_DATA_KEY_ARN'],
    ],
  ])('refuses %s with %o', (environment, values, paths) => {
    expect(issues({ DEPLOY_ENVIRONMENT: environment, ...values })).toEqual(
      expect.arrayContaining(paths),
    );
  });
});
