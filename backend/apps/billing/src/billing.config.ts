import { z } from 'zod';
import {
  BillingLimits,
  Currency,
  PlanPeriodicity,
  UsageMetric,
} from '@contracts/billing';
import { PlanFeature } from '@contracts/identity';
import {
  DeployEnvironment,
  EnvironmentAllowance,
  envJson,
  envNumber,
  secret,
  serviceConfigSchema,
} from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';
import { BillingDefaults } from './shared/constants/billing-defaults.constants.ts';
import { FakePaymentOutcome } from './shared/enums/fake-payment-outcome.enum.ts';
import { PaymentProviderKind } from './shared/enums/payment-provider-kind.enum.ts';

/** `dev` may still use the fake provider; `staging` and `prod` never charge until a real provider lands. */
const PAYMENT_PROVIDER = new EnvironmentAllowance<PaymentProviderKind>(
  'BILLING_PAYMENT_PROVIDER',
  {
    [DeployEnvironment.Dev]: [
      PaymentProviderKind.Fake,
      PaymentProviderKind.None,
    ],
    [DeployEnvironment.Staging]: [PaymentProviderKind.None],
    [DeployEnvironment.Prod]: [PaymentProviderKind.None],
  },
);

const CatalogPlanSchema = z.strictObject({
  code: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1).max(BillingLimits.planNameMaxLength),
  priceMinor: z.int().min(0),
  currency: z.enum(Currency),
  periodicity: z.enum(PlanPeriodicity),
  quotas: z
    .array(
      z.strictObject({
        metric: z.enum(UsageMetric),
        limit: z.int().min(0),
        unitPriceMinor: z.int().min(0).optional(),
      }),
    )
    .max(BillingLimits.maxQuotasPerPlan),
  features: z.array(z.enum(PlanFeature)).max(BillingLimits.maxFeaturesPerPlan),
});

const PlanCatalogSchema = envJson(
  z.array(CatalogPlanSchema).max(BillingLimits.maxPlans),
).refine(
  (plans) => new Set(plans.map((plan) => plan.code)).size === plans.length,
  { message: 'BILLING_PLAN_CATALOG repeats a plan code' },
);

/**
 * Billing configuration. Trial and grace days are required and have no default: they are a
 * business decision of whoever uses the template (the local environment uses 14 and 7). So are the plans:
 * `BILLING_PLAN_CATALOG` is the JSON list of plans the seed task restores by `code`, and `BILLING_TRIAL_PLAN` the code
 * a new tenant's subscription opens with, which must be in the catalog when one is given.
 * `BILLING_PAYMENT_WEBHOOK_SECRET` is the Standard Webhooks secret the payment provider signs its notices with; without
 * it, billing refuses every notice.
 */
export const billingConfigSchema = serviceConfigSchema
  .extend({
    ...internalHttpConfigSchema.shape,
    BILLING_TRIAL_DAYS: envNumber({ min: 0 }),
    BILLING_GRACE_DAYS: envNumber({ min: 0 }),
    BILLING_INVOICE_SERIES: z
      .string()
      .regex(/^[A-Z0-9]{1,8}$/)
      .default(BillingDefaults.invoiceSeries),
    BILLING_TRIAL_PLAN: z.string().min(1),
    BILLING_PLAN_CATALOG: PlanCatalogSchema.default([]),
    BILLING_PAYMENT_PROVIDER: z
      .enum(PaymentProviderKind)
      .default(PaymentProviderKind.Fake),
    BILLING_FAKE_PAYMENT_OUTCOME: z
      .enum(FakePaymentOutcome)
      .default(FakePaymentOutcome.Approved),
    BILLING_PAYMENT_WEBHOOK_SECRET: secret({ minLength: 32 }).optional(),
  })
  .superRefine((config, ctx) => {
    PAYMENT_PROVIDER.check(
      config.DEPLOY_ENVIRONMENT,
      config.BILLING_PAYMENT_PROVIDER,
      ctx,
    );
    if (
      config.BILLING_PLAN_CATALOG.length > 0 &&
      !config.BILLING_PLAN_CATALOG.some(
        (plan) => plan.code === config.BILLING_TRIAL_PLAN,
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['BILLING_TRIAL_PLAN'],
        message: 'BILLING_TRIAL_PLAN is not in BILLING_PLAN_CATALOG',
      });
    }
  });

export type BillingConfig = z.output<typeof billingConfigSchema>;
