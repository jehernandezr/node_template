import { PlanFeature } from '@contracts/identity';
import {
  Currency,
  InvoiceLineKind,
  InvoiceStatus,
  PlanPeriodicity,
  SubscriptionStatus,
  UsageMetric,
} from '../../enums/billing.enum.js';

/** Fixed UUIDv7 identifiers so the tests are reproducible. */
export const Ids = {
  user: '0190f2a4-7b3c-7d4e-8f00-000000000001',
  tenant: '0190f2a4-7b3c-7d4e-8f00-000000000002',
  item: '0190f2a4-7b3c-7d4e-8f00-000000000003',
  other: '0190f2a4-7b3c-7d4e-8f00-000000000004',
} as const;

/** Instante ISO 8601 fijo. */
export const Now = '2026-11-13T12:00:00.000Z';

/** UUID v4: does not meet the contract, which requires v7. */
export const UuidV4 = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

/** November billing period. */
export const Period = { start: '2026-11-01', end: '2026-11-30' } as const;

/** Amount of a monthly plan in dollars. */
export const Price = { amountMinor: 4900, currency: Currency.Usd } as const;

/** Sample plan with one quota and one feature. */
export const Plan = {
  id: Ids.item,
  name: 'Equipo',
  price: Price,
  periodicity: PlanPeriodicity.Monthly,
  quotas: [{ metric: UsageMetric.Users, limit: 10 }],
  features: [PlanFeature.Billing],
} as const;

/** Sample subscription on the plan above. */
export const Subscription = {
  id: Ids.other,
  plan: Plan,
  status: SubscriptionStatus.Active,
  period: Period,
} as const;

/** Sample invoice with one fixed charge line. */
export const Invoice = {
  id: Ids.item,
  number: 'FAC-0001',
  period: Period,
  status: InvoiceStatus.Issued,
  currency: Currency.Usd,
  lines: [
    {
      kind: InvoiceLineKind.Plan,
      planName: 'Team',
      metric: null,
      quantity: null,
      amount: Price,
    },
  ],
  total: Price,
} as const;

/** Valid usage record with its idempotency key. */
export const UsageRecord = {
  metric: UsageMetric.ApiCalls,
  quantity: 5,
  windowStart: Now,
  key: 'tasks:tenant:api_calls:2026-11-13T12:00',
} as const;
