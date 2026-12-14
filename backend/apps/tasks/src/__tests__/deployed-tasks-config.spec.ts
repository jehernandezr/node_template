import { FixedClock } from '@platform/kernel/test-utils';
import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { CachePort, InMemoryCache } from '@platform/cache';
import {
  DeployedServiceHost,
  PlainDataStores,
} from '@platform/service/test-utils';
import { tasksConfigSchema } from '../tasks.config.ts';
import { tasksService } from '../tasks.service.ts';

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

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'tasks platform ports with its %s values',
  (environment) => {
    it('starts on adapters shared by every instance', async () => {
      await expect(
        DeployedServiceHost.start(tasksService, deployed(environment)),
      ).resolves.toEqual([]);
    });
  },
);

it('refuses to start tasks in staging with an in-memory cache', async () => {
  await expect(
    DeployedServiceHost.start(
      tasksService,
      deployed(DeployEnvironment.Staging),
      (builder) =>
        builder
          .overrideProvider(CachePort)
          .useValue(new InMemoryCache({ clock: new FixedClock() })),
    ),
  ).rejects.toThrow(/staging cannot run on .*CachePort: InMemoryCache/);
});
