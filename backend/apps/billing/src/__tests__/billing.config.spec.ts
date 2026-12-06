import { randomBytes } from 'node:crypto';
import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { PaymentProviderKind } from '../shared/enums/payment-provider-kind.enum.ts';
import { billingConfigSchema } from '../billing.config.ts';
import { DemoPlanCatalog } from './utils/demo-plan-catalog.ts';

const environment = (values: ConfigEnv): ConfigEnv => ({
  SERVICE_NAME: 'billing',
  BILLING_TRIAL_DAYS: '14',
  BILLING_GRACE_DAYS: '7',
  BILLING_TRIAL_PLAN: 'inicio',
  INTERNAL_API_SHARED_SECRET: randomBytes(32).toString('base64url'),
  ...values,
});

const issues = (values: ConfigEnv): string[] => {
  const result = billingConfigSchema.safeParse(environment(values));
  return result.success
    ? []
    : result.error.issues.map((issue) => String(issue.path[0]));
};

describe('billingConfigSchema', () => {
  it('uses the fake provider locally by default', () => {
    expect(
      billingConfigSchema.parse(environment({})).BILLING_PAYMENT_PROVIDER,
    ).toBe(PaymentProviderKind.Fake);
  });

  it.each([PaymentProviderKind.Fake, PaymentProviderKind.None])(
    'accepts the %s provider in dev',
    (provider) => {
      expect(
        issues({
          DEPLOY_ENVIRONMENT: DeployEnvironment.Dev,
          BILLING_PAYMENT_PROVIDER: provider,
        }),
      ).toEqual([]);
    },
  );

  it.each([DeployEnvironment.Staging, DeployEnvironment.Prod])(
    'accepts only the none provider in %s',
    (deployEnvironment) => {
      expect(
        issues({
          DEPLOY_ENVIRONMENT: deployEnvironment,
          BILLING_PAYMENT_PROVIDER: PaymentProviderKind.Fake,
        }),
      ).toEqual(['BILLING_PAYMENT_PROVIDER']);
      expect(issues({ DEPLOY_ENVIRONMENT: deployEnvironment })).toEqual([
        'BILLING_PAYMENT_PROVIDER',
      ]);
      expect(
        issues({
          DEPLOY_ENVIRONMENT: deployEnvironment,
          BILLING_PAYMENT_PROVIDER: PaymentProviderKind.None,
        }),
      ).toEqual([]);
    },
  );

  it('reads the plan catalog from its JSON form', () => {
    const config = billingConfigSchema.parse(
      environment(DemoPlanCatalog.environment()),
    );

    expect(config.BILLING_PLAN_CATALOG).toEqual(DemoPlanCatalog.PLANS);
  });

  it('starts with an empty catalog when none is given', () => {
    expect(
      billingConfigSchema.parse(environment({})).BILLING_PLAN_CATALOG,
    ).toEqual([]);
  });

  it('requires the trial plan', () => {
    expect(issues({ BILLING_TRIAL_PLAN: undefined })).toEqual([
      'BILLING_TRIAL_PLAN',
    ]);
  });

  it('rejects a trial plan that is not in the catalog', () => {
    expect(
      issues({
        ...DemoPlanCatalog.environment(),
        BILLING_TRIAL_PLAN: 'missing',
      }),
    ).toEqual(['BILLING_TRIAL_PLAN']);
  });

  it.each([
    ['text that is not JSON', '[{code}]'],
    ['a plan without a currency', '[{"code":"a","name":"A"}]'],
    [
      'the same code twice',
      JSON.stringify([DemoPlanCatalog.PLANS[0], DemoPlanCatalog.PLANS[0]]),
    ],
  ])('rejects a catalog with %s', (_, catalog) => {
    expect(new Set(issues({ BILLING_PLAN_CATALOG: catalog }))).toEqual(
      new Set(['BILLING_PLAN_CATALOG']),
    );
  });
});
