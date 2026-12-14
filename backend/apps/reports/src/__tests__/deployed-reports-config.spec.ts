import { FixedClock } from '@platform/kernel/test-utils';
import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { CachePort, InMemoryCache } from '@platform/cache';
import {
  DeployedServiceHost,
  PlainDataStores,
} from '@platform/service/test-utils';
import { reportsConfigSchema } from '../reports.config.ts';
import { reportsService } from '../reports.service.ts';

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

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'reports data stores with its %s values',
  (environment) => {
    it('refuses PostgreSQL and Valkey without TLS', () => {
      expect(
        PlainDataStores.refused(reportsService, deployed(environment)),
      ).toEqual(['DB_SSL', 'VALKEY_TLS']);
    });
  },
);

it('lets a local reports reach PostgreSQL and Valkey without TLS', () => {
  expect(
    PlainDataStores.refused(reportsService, {
      ...deployed(DeployEnvironment.Dev),
      DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
    }),
  ).toEqual([]);
});

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'reports platform ports with its %s values',
  (environment) => {
    it('starts on adapters shared by every instance', async () => {
      await expect(
        DeployedServiceHost.start(reportsService, deployed(environment)),
      ).resolves.toEqual([]);
    });
  },
);

it('refuses to start reports in staging with an in-memory cache', async () => {
  await expect(
    DeployedServiceHost.start(
      reportsService,
      deployed(DeployEnvironment.Staging),
      (builder) =>
        builder
          .overrideProvider(CachePort)
          .useValue(new InMemoryCache({ clock: new FixedClock() })),
    ),
  ).rejects.toThrow(/staging cannot run on .*CachePort: InMemoryCache/);
});
