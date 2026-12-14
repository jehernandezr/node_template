import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  Currency,
  InvoiceLineKind,
  InvoiceStatus,
  UsageMetric,
} from '@contracts/billing';
import { InvalidMoneyError } from '@platform/kernel';
import { InvoiceLineEntity } from '../entities/invoice-line.entity.ts';
import { InvoiceEntity } from '../entities/invoice.entity.ts';
import { InvoiceMapper } from '../invoice.mapper.ts';

const ISSUED_AT = new FixedClock().now();

const ids = new SequentialIdGenerator();

const rowWithTotal = (totalMinor: string): InvoiceEntity =>
  Object.assign(new InvoiceEntity(), {
    id: ids.next().toString(),
    number: 'FAC-000001',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    status: InvoiceStatus.Issued,
    currency: Currency.Cop,
    totalMinor,
    issuedAt: ISSUED_AT,
    failedAttempts: 0,
    paidAt: null,
    nextCollectionAt: null,
  });

describe('InvoiceMapper', () => {
  it('reads the stored bigint total as minor units', () => {
    expect(
      InvoiceMapper.toDomain(rowWithTotal('189000'), []).snapshot().totalMinor,
    ).toBe(189_000);
  });

  it('refuses a stored total above the safe integers instead of rounding it', () => {
    expect(() =>
      InvoiceMapper.toDomain(rowWithTotal('9007199254740993'), []),
    ).toThrow(InvalidMoneyError);
  });

  it('reads each line kind with only the parameters it stores', () => {
    const line = (
      position: number,
      kind: InvoiceLineKind,
      parameters: Partial<InvoiceLineEntity>,
    ) =>
      Object.assign(new InvoiceLineEntity(), {
        position,
        kind,
        description: 'Line',
        planName: null,
        metric: null,
        quantity: null,
        amountMinor: '100',
        ...parameters,
      });

    expect(
      InvoiceMapper.toDomain(rowWithTotal('300'), [
        line(2, InvoiceLineKind.Usage, {
          metric: UsageMetric.ApiCalls,
          quantity: '1500',
        }),
        line(0, InvoiceLineKind.Plan, { planName: 'Pro' }),
        line(1, InvoiceLineKind.PlanChange, {}),
      ]).snapshot().lines,
    ).toEqual([
      { kind: InvoiceLineKind.Plan, planName: 'Pro', amountMinor: 100 },
      { kind: InvoiceLineKind.PlanChange, amountMinor: 100 },
      {
        kind: InvoiceLineKind.Usage,
        metric: UsageMetric.ApiCalls,
        quantity: 1_500,
        amountMinor: 100,
      },
    ]);
  });
});
