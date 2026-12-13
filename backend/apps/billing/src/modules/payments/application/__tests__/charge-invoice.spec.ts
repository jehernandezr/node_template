import { TenantTestContext } from '@platform/persistence/test-utils';
import { Currency } from '@contracts/billing';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PaymentStatus } from '../../domain/payment-status.enum.ts';
import { ApprovingPaymentProvider } from '../../../../__tests__/utils/approving-payment-provider.ts';
import {
  CrashingAfterChargeAttempts,
  InMemoryPaymentAttempts,
} from '../../../../__tests__/utils/in-memory-payment-attempts.ts';
import { ChargeInvoiceUseCase } from '../charge-invoice.use-case.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const REQUEST = {
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  invoiceId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9d01',
  invoiceNumber: 'FAC-000001',
  attempt: 1,
  amountMinor: 189_000,
  currency: Currency.Cop,
};

class ChargeHarness {
  readonly clock = new FixedClock(new Date('2026-12-01T00:05:00.000Z'));
  readonly provider = new ApprovingPaymentProvider();
  readonly tenant = new TenantTestContext(new RecordingLogger());
  readonly attempts: InMemoryPaymentAttempts;
  private readonly ids = new SequentialIdGenerator();

  constructor(
    attemptsOf: (tenant: TenantTestContext) => InMemoryPaymentAttempts = (
      tenant,
    ) => new InMemoryPaymentAttempts(tenant),
  ) {
    this.attempts = attemptsOf(this.tenant);
  }

  /**
   * Runs `fn` with the tenant of the request, as the use case does.
   * @param fn Work on the attempts.
   * @returns What `fn` returns.
   */
  inTenant<T>(fn: () => Promise<T>): Promise<T> {
    return this.tenant.run(REQUEST.tenantId, fn);
  }

  /**
   * A service replica: its own use case over the same database and the same provider.
   * @returns The use case of that replica.
   */
  replica(): ChargeInvoiceUseCase {
    return this.tenant.delivered(
      new ChargeInvoiceUseCase(
        this.provider,
        this.attempts,
        this.ids,
        this.clock,
      ),
    );
  }
}

describe('ChargeInvoiceUseCase', () => {
  describe('when the process dies between charging and recording the answer', () => {
    it('asks the provider about the open attempt on the next run instead of charging again', async () => {
      const harness = new ChargeHarness(
        (tenant) => new CrashingAfterChargeAttempts(tenant),
      );
      await expect(harness.replica().execute(REQUEST)).rejects.toThrow(
        'process died',
      );
      harness.clock.advance(ChargeInvoiceUseCase.ABANDONED_AFTER_MS);

      const result = await harness.replica().execute(REQUEST);

      expect(result.status).toBe(PaymentStatus.Approved);
      expect(harness.provider.chargeCount()).toBe(1);
    });

    it('leaves an attempt that is still in flight to the run that asked for it', async () => {
      const harness = new ChargeHarness(
        (tenant) => new CrashingAfterChargeAttempts(tenant),
      );
      await harness
        .replica()
        .execute(REQUEST)
        .catch(() => undefined);

      const result = await harness.replica().execute(REQUEST);

      expect(result).toEqual({ status: PaymentStatus.Requested });
      expect(harness.provider.chargeCount()).toBe(1);
    });
  });

  describe('when two replicas collect the same invoice at once', () => {
    it('charges it once: the second one does not get the attempt', async () => {
      const harness = new ChargeHarness();

      const results = await Promise.all([
        harness.replica().execute(REQUEST),
        harness.replica().execute(REQUEST),
      ]);

      expect(harness.provider.chargeCount()).toBe(1);
      expect(results.map((result) => result.status).sort()).toEqual([
        PaymentStatus.Approved,
        PaymentStatus.Requested,
      ]);
    });
  });

  it('answers a resolved attempt with its result without calling the provider', async () => {
    const harness = new ChargeHarness();
    await harness.replica().execute(REQUEST);

    const again = await harness.replica().execute(REQUEST);

    expect(again).toEqual({ status: PaymentStatus.Approved });
    expect(harness.provider.chargeCount()).toBe(1);
  });

  it('charges the next attempt of a declined invoice as a new charge', async () => {
    const harness = new ChargeHarness();
    await harness.replica().execute(REQUEST);

    await harness.replica().execute({ ...REQUEST, attempt: 2 });

    expect(harness.provider.chargeCount()).toBe(2);
  });

  it('charges an abandoned attempt the provider never received, with the same key', async () => {
    const harness = new ChargeHarness();
    const { attempts } = harness;
    await harness.inTenant(() =>
      attempts.reserve({
        id: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e09',
        invoiceId: REQUEST.invoiceId,
        attempt: 1,
        status: PaymentStatus.Requested,
        requestedAt: harness.clock.now(),
      }),
    );
    harness.clock.advance(ChargeInvoiceUseCase.ABANDONED_AFTER_MS);

    const result = await harness.replica().execute(REQUEST);

    expect(result.status).toBe(PaymentStatus.Approved);
    expect(attempts.all()).toEqual([
      expect.objectContaining({
        id: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e09',
        status: PaymentStatus.Approved,
      }),
    ]);
  });
});
