import { z } from 'zod';
import { DeployedFlag } from '../deployed-flag.ts';
import { DeployEnvironment } from '../enums/deploy-environment.enum.ts';

const flag = new DeployedFlag('STORE_TLS');

const schema = z
  .object({
    DEPLOY_ENVIRONMENT: z.enum(DeployEnvironment),
    STORE_TLS: z.boolean(),
  })
  .superRefine((config, ctx) =>
    flag.check(config.DEPLOY_ENVIRONMENT, config.STORE_TLS, ctx),
  );

describe('DeployedFlag', () => {
  it('lets only local turn the flag off', () => {
    expect(flag.allows(DeployEnvironment.Local, false)).toBe(true);
    expect(flag.allows(DeployEnvironment.Dev, false)).toBe(false);
    expect(flag.allows(DeployEnvironment.Staging, false)).toBe(false);
    expect(flag.allows(DeployEnvironment.Prod, false)).toBe(false);
  });

  it('accepts the flag on in every environment', () => {
    expect(flag.allows(DeployEnvironment.Prod, true)).toBe(true);
    expect(flag.allows(DeployEnvironment.Local, true)).toBe(true);
  });

  it('adds an issue on the variable when a deployed environment turns it off', () => {
    const result = schema.safeParse({
      DEPLOY_ENVIRONMENT: DeployEnvironment.Staging,
      STORE_TLS: false,
    });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['STORE_TLS'],
        message: 'STORE_TLS must be true in staging',
      }),
    ]);
  });
});
