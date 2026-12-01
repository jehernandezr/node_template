import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { PlainDataStores } from '@platform/service/test-utils';
import { tasksConfigSchema } from '../tasks.config.js';
import { tasksService } from '../../tasks.service.js';

const deployed = (environment: DeployEnvironment): ConfigEnv =>
  DeployedServiceEnvironment.of('tasks', environment, {});

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'tasks with its %s values',
  (environment) => {
    it('starts without the shared internal API secret', () => {
      expect(
        tasksConfigSchema.safeParse(deployed(environment)).error,
      ).toBeUndefined();
    });
  },
);

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'tasks data stores with its %s values',
  (environment) => {
    it('refuses PostgreSQL and Valkey without TLS', () => {
      expect(
        PlainDataStores.refused(tasksService, deployed(environment)),
      ).toEqual(['DB_SSL', 'VALKEY_TLS']);
    });
  },
);

it('lets a local tasks reach PostgreSQL and Valkey without TLS', () => {
  expect(
    PlainDataStores.refused(tasksService, {
      ...deployed(DeployEnvironment.Dev),
      DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
    }),
  ).toEqual([]);
});
