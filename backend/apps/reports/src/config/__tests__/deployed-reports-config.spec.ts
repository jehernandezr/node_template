import { type ConfigEnv, type DeployEnvironment } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { reportsConfigSchema } from '../reports.config.js';

const deployed = (environment: DeployEnvironment): ConfigEnv =>
  DeployedServiceEnvironment.of('reports', environment, {});

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'reports with its %s values',
  (environment) => {
    it('starts without the shared internal API secret', () => {
      expect(
        reportsConfigSchema.safeParse(deployed(environment)).error,
      ).toBeUndefined();
    });
  },
);
