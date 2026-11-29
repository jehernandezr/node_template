import { type ConfigEnv, type DeployEnvironment } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { tasksConfigSchema } from '../tasks.config.js';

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
