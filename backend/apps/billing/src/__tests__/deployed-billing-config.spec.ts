import { FixedClock } from '@platform/kernel/test-utils';
import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { DeployedServiceEnvironment } from '@platform/config/test-utils';
import { CachePort, InMemoryCache } from '@platform/cache';
import {
  DeployedServiceHost,
  PlainDataStores,
} from '@platform/service/test-utils';
import { PaymentProviderKind } from '../shared/enums/payment-provider-kind.enum.ts';
import { billingConfigSchema } from '../billing.config.ts';
import { billingService } from '../billing.service.ts';

const deployed = (environment: DeployEnvironment): ConfigEnv =>
  DeployedServiceEnvironment.of('billing', environment, {});

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'billing with its %s values',
  (environment) => {
    it('starts without the shared internal API secret', () => {
      expect(
        billingConfigSchema.safeParse(deployed(environment)).error,
      ).toBeUndefined();
    });
  },
);

describe.each([DeployEnvironment.Staging, DeployEnvironment.Prod])(
  'billing with its %s values',
  (environment) => {
    it('never charges', () => {
      expect(
        billingConfigSchema.parse(deployed(environment))
          .BILLING_PAYMENT_PROVIDER,
      ).toBe(PaymentProviderKind.None);
    });

    it('rejects the fake provider', () => {
      expect(
        billingConfigSchema.safeParse({
          ...deployed(environment),
          BILLING_PAYMENT_PROVIDER: PaymentProviderKind.Fake,
        }).success,
      ).toBe(false);
    });
  },
);

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'billing data stores with its %s values',
  (environment) => {
    it('refuses PostgreSQL and Valkey without TLS', () => {
      expect(
        PlainDataStores.refused(billingService, deployed(environment)),
      ).toEqual(['DB_SSL', 'VALKEY_TLS']);
    });
  },
);

it('lets a local billing reach PostgreSQL and Valkey without TLS', () => {
  expect(
    PlainDataStores.refused(billingService, {
      ...deployed(DeployEnvironment.Dev),
      DEPLOY_ENVIRONMENT: DeployEnvironment.Local,
    }),
  ).toEqual([]);
});

describe.each(DeployedServiceEnvironment.ENVIRONMENTS)(
  'billing platform ports with its %s values',
  (environment) => {
    it('starts on adapters shared by every instance', async () => {
      await expect(
        DeployedServiceHost.start(billingService, deployed(environment)),
      ).resolves.toEqual([]);
    });
  },
);

it('refuses to start billing in staging with an in-memory cache', async () => {
  await expect(
    DeployedServiceHost.start(
      billingService,
      deployed(DeployEnvironment.Staging),
      (builder) =>
        builder
          .overrideProvider(CachePort)
          .useValue(new InMemoryCache({ clock: new FixedClock() })),
    ),
  ).rejects.toThrow(/staging cannot run on .*CachePort: InMemoryCache/);
});
