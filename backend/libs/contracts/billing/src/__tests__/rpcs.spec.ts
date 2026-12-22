import { Compensation, validateContract } from '@contracts/platform';
import { billingContract } from '../contract.ts';
import { BillingRpc } from '../enums/identifiers.enum.ts';
import { Currency, InvoiceStatus, UsageMetric } from '../enums/billing.enum.ts';
import { Ids, Now, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(billingContract.rpcs);

describe('billing internal RPCs', () => {
  it('uses every BillingRpc value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(BillingRpc).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('keeps the reads free of compensation', () => {
    for (const op of [
      billingContract.rpcs.getEntitlements,
      billingContract.rpcs.checkQuota,
      billingContract.rpcs.listInvoiceChanges,
    ]) {
      expect(op.mutating).toBe(false);
      expect(op.compensatedBy).toBeUndefined();
    }
  });

  it('compensates the account opening with its close', () => {
    expect(billingContract.rpcs.openAccount.compensatedBy).toBe(
      BillingRpc.CloseAccount,
    );
  });

  it.each([
    ['closeAccount'],
    ['markInvoicePaid'],
    ['markInvoiceFailed'],
    ['reconcilePayments'],
  ] as const)('leaves %s without compensation and with a reason', (name) => {
    const op = billingContract.rpcs[name];
    expect(op.compensatedBy).toBe(Compensation.None);
    expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
  });

  it('compensates the sync and the finalize of a move with the abort', () => {
    expect(billingContract.rpcs.tenantMoveSync.compensatedBy).toBe(
      BillingRpc.TenantMoveAbort,
    );
    expect(billingContract.rpcs.tenantMoveFinalize.compensatedBy).toBe(
      BillingRpc.TenantMoveAbort,
    );
  });

  it('rejects a quota check that requests nothing', () => {
    const { input } = billingContract.rpcs.checkQuota;
    expect(
      validateContract(input, {
        tenantId: Ids.tenant,
        metric: UsageMetric.ApiCalls,
        requested: 0,
      }).ok,
    ).toBe(false);
    expect(
      validateContract(input, {
        tenantId: Ids.tenant,
        metric: UsageMetric.ApiCalls,
        requested: 3,
      }).ok,
    ).toBe(true);
  });

  it('validates the input of the invoice payment', () => {
    const { input } = billingContract.rpcs.markInvoicePaid;
    const valid = {
      tenantId: Ids.tenant,
      invoiceId: Ids.item,
      paidAt: Now,
      reference: 'payment-2026-11-13',
      amount: { amountMinor: 189_000, currency: 'COP' },
    };
    expect(validateContract(input, valid).ok).toBe(true);
    expect(validateContract(input, { ...valid, reference: '' }).ok).toBe(false);
    expect(validateContract(input, { ...valid, paidAt: 'yesterday' }).ok).toBe(
      false,
    );
    expect(validateContract(input, { ...valid, tenantId: UuidV4 }).ok).toBe(
      false,
    );
  });

  it('validates the input of the invoice failure with an optional reason', () => {
    const { input } = billingContract.rpcs.markInvoiceFailed;
    const valid = {
      tenantId: Ids.tenant,
      invoiceId: Ids.item,
      failedAt: Now,
    };
    expect(validateContract(input, valid).ok).toBe(true);
    expect(
      validateContract(input, { ...valid, reason: 'Tarjeta rechazada' }).ok,
    ).toBe(true);
    expect(validateContract(input, { ...valid, reason: '' }).ok).toBe(false);
  });

  it('pages the invoices of a tenant with their issue and payment dates', () => {
    const { input, output } = billingContract.rpcs.listInvoiceChanges;
    const invoice = {
      id: Ids.item,
      number: 'FAC-000001',
      period: { start: '2026-10-01', end: '2026-10-31' },
      status: InvoiceStatus.Paid,
      currency: Currency.Cop,
      total: { amountMinor: 49_900, currency: Currency.Cop },
      issuedAt: Now,
      paidAt: Now,
    };
    expect(
      validateContract(input, { tenantId: Ids.tenant, limit: 50 }).ok,
    ).toBe(true);
    expect(validateContract(input, { tenantId: UuidV4 }).ok).toBe(false);
    expect(
      validateContract(output, { items: [invoice], nextCursor: null }).ok,
    ).toBe(true);
    expect(
      validateContract(output, {
        items: [{ ...invoice, paidAt: undefined }],
        nextCursor: null,
      }).ok,
    ).toBe(false);
  });

  it('validates the input of the account opening', () => {
    const { input } = billingContract.rpcs.openAccount;
    expect(
      validateContract(input, {
        tenantId: Ids.tenant,
        ownerUserId: Ids.user,
      }).ok,
    ).toBe(true);
    expect(
      validateContract(input, {
        tenantId: UuidV4,
        ownerUserId: Ids.user,
      }).ok,
    ).toBe(false);
  });

  it('accepts a settlement line without reference and rejects a report over the limit', () => {
    const { input } = billingContract.rpcs.reconcilePayments;
    const line = {
      lineId: 'line-1',
      amount: { amountMinor: 1000, currency: Currency.Cop },
      settledAt: Now,
      reference: null,
    };
    const report = {
      tenantId: Ids.tenant,
      run: 'gateway-2026-12',
      from: Now,
      to: Now,
      lines: [line],
    };

    expect(input.safeParse(report).success).toBe(true);
    expect(
      input.safeParse({ ...report, lines: Array(1_001).fill(line) }).success,
    ).toBe(false);
  });
});
