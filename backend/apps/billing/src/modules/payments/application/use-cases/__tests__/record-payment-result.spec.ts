import { SilentLogger } from '@platform/messaging/test-utils';
import { TenantTestContext } from '@platform/persistence/test-utils';
import { BillingErrorCode } from '@contracts/billing';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import type { PaymentAttempt } from '../../../domain/payment-attempt.js';
import { PaymentStatus } from '../../../domain/payment-status.enum.js';
import { InMemoryPaymentAttempts } from '../../../../../__tests__/utils/in-memory-payment-attempts.js';
import type { PaymentNotice } from '../../payments.facade.js';
import { RecordPaymentResultUseCase } from '../record-payment-result.use-case.js';

const TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
const OTHER_TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a02';
const INVOICE = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9d01';
const REQUESTED_AT = new Date('2026-12-01T00:05:00.000Z');

class JobReservingFirstAttempts extends InMemoryPaymentAttempts {
  constructor(
    tenant: TenantTestContext,
    private readonly reservedByJob: PaymentAttempt,
  ) {
    super(tenant);
  }

  override async reserve(attempt: PaymentAttempt): Promise<boolean> {
    if (attempt.attempt === this.reservedByJob.attempt) {
      await super.reserve(this.reservedByJob);
    }
    return super.reserve(attempt);
  }
}

class NoticeHarness {
  readonly tenant = new TenantTestContext(new SilentLogger());
  readonly attempts: InMemoryPaymentAttempts;

  constructor(
    attemptsOf: (tenant: TenantTestContext) => InMemoryPaymentAttempts = (
      tenant,
    ) => new InMemoryPaymentAttempts(tenant),
  ) {
    this.attempts = attemptsOf(this.tenant);
  }

  /**
   * A use case over the in-memory attempts, with fixed ids and clock.
   * @returns The use case under test.
   */
  get record(): RecordPaymentResultUseCase {
    return this.tenant.delivered(
      new RecordPaymentResultUseCase(
        this.attempts,
        new SequentialIdGenerator(),
        new FixedClock(REQUESTED_AT),
      ),
    );
  }

  /**
   * Stores an attempt of the invoice as if an earlier run had written it.
   * @param attempt Attempt number.
   * @param status Its status.
   * @param id Its id, `attempt-<number>` by default.
   */
  async anAttempt(
    attempt: number,
    status: PaymentStatus,
    id = `attempt-${String(attempt)}`,
  ): Promise<void> {
    await this.inTenant(() =>
      this.attempts.reserve({
        id,
        invoiceId: INVOICE,
        attempt,
        status,
        requestedAt: REQUESTED_AT,
      }),
    );
  }

  /**
   * Runs `fn` with the tenant of the notices, as the use case does.
   * @param fn Work on the attempts.
   * @returns What `fn` returns.
   */
  inTenant<T>(fn: () => Promise<T>): Promise<T> {
    return this.tenant.run(TENANT, fn);
  }

  /**
   * A notice that the provider declined the charge.
   * @param nextAttempt Attempt the notice reports.
   * @param attemptId Id of the attempt, when the notice carries one.
   * @returns The notice.
   */
  declined(nextAttempt: number, attemptId?: string): PaymentNotice {
    return {
      tenantId: TENANT,
      invoiceId: INVOICE,
      nextAttempt,
      result: { status: PaymentStatus.Declined, reason: 'card_declined' },
      ...(attemptId === undefined ? {} : { attemptId }),
    };
  }

  /**
   * A notice that the provider approved the charge.
   * @param nextAttempt Attempt the notice reports.
   * @param reference Reference of the charge at the provider.
   * @param attemptId Id of the attempt, when the notice carries one.
   * @returns The notice.
   */
  approved(
    nextAttempt: number,
    reference: string,
    attemptId?: string,
  ): PaymentNotice {
    return {
      tenantId: TENANT,
      invoiceId: INVOICE,
      nextAttempt,
      result: { status: PaymentStatus.Approved, reference },
      ...(attemptId === undefined ? {} : { attemptId }),
    };
  }

  /**
   * The stored attempts by number, without the fields the tests ignore.
   * @returns Attempt number and status of each row.
   */
  rows(): readonly { attempt: number; status: PaymentStatus }[] {
    return this.attempts
      .all()
      .map(({ attempt, status }) => ({ attempt, status }))
      .sort((left, right) => left.attempt - right.attempt);
  }
}

describe('RecordPaymentResultUseCase', () => {
  it('records the same decline once when the provider reports it twice', async () => {
    const harness = new NoticeHarness();

    const { attempt: first } = await harness.record.execute(
      harness.declined(1),
    );
    const { attempt: again } = await harness.record.execute(
      harness.declined(2),
    );

    expect([first, again]).toEqual([1, 1]);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
    ]);
  });

  it('applies the webhook of a decline the job already recorded to that same attempt', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Declined);

    const { attempt } = await harness.record.execute(harness.declined(2));

    expect(attempt).toBe(1);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
    ]);
  });

  it('resolves the attempt still waiting for the provider', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Declined);
    await harness.anAttempt(2, PaymentStatus.Pending);

    const { attempt } = await harness.record.execute(harness.declined(2));

    expect(attempt).toBe(2);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Declined },
    ]);
  });

  it('applies a late notice to the attempt it names, not to the retry in flight', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Declined, 'first');
    await harness.anAttempt(2, PaymentStatus.Pending, 'second');

    const { attempt } = await harness.record.execute(
      harness.declined(2, 'first'),
    );

    expect(attempt).toBe(1);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Pending },
    ]);
  });

  it('refuses a notice that contradicts the result recorded for the attempt it names and leaves the retry in flight alone', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Declined, 'first');
    await harness.anAttempt(2, PaymentStatus.Requested, 'second');

    const notice = harness.record.execute(
      harness.approved(2, 'ref-of-first', 'first'),
    );

    await expect(notice).rejects.toMatchObject({
      code: BillingErrorCode.InvoiceInvalidState,
    });
    await expect(
      harness.inTenant(() => harness.attempts.findById(INVOICE, 'second')),
    ).resolves.toEqual({
      id: 'second',
      invoiceId: INVOICE,
      attempt: 2,
      status: PaymentStatus.Requested,
      requestedAt: REQUESTED_AT,
    });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Requested },
    ]);
  });

  it('refuses a notice without an attempt instead of resolving the attempt the job reserved meanwhile', async () => {
    const harness = new NoticeHarness(
      (tenant) =>
        new JobReservingFirstAttempts(tenant, {
          id: 'job',
          invoiceId: INVOICE,
          attempt: 2,
          status: PaymentStatus.Requested,
          requestedAt: REQUESTED_AT,
        }),
    );
    await harness.anAttempt(1, PaymentStatus.Declined);

    const notice = harness.record.execute(harness.approved(2, 'gateway-late'));

    await expect(notice).rejects.toMatchObject({
      code: BillingErrorCode.InvoiceInvalidState,
    });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Requested },
    ]);
  });

  it('answers with the attempt another copy of the same notice recorded meanwhile', async () => {
    const harness = new NoticeHarness(
      (tenant) =>
        new JobReservingFirstAttempts(tenant, {
          id: 'copy',
          invoiceId: INVOICE,
          attempt: 2,
          status: PaymentStatus.Approved,
          requestedAt: REQUESTED_AT,
          reference: 'gateway-late',
        }),
    );
    await harness.anAttempt(1, PaymentStatus.Declined);

    const { attempt } = await harness.record.execute(
      harness.approved(2, 'gateway-late'),
    );

    expect(attempt).toBe(2);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Approved },
    ]);
  });

  it('records a payment that arrives after a decline as the next attempt', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Declined);

    const { attempt } = await harness.record.execute(
      harness.approved(2, 'gateway-late'),
    );

    expect(attempt).toBe(2);
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Declined },
      { attempt: 2, status: PaymentStatus.Approved },
    ]);
  });

  it('answers a repeat of an earlier approval with its attempt, not as another charge', async () => {
    const harness = new NoticeHarness();
    await harness.record.execute(harness.approved(1, 'gateway-1'));
    await harness.record.execute(harness.approved(2, 'gateway-2'));

    const repeat = await harness.record.execute(
      harness.approved(3, 'gateway-1'),
    );

    expect(repeat).toEqual({ attempt: 1, unmatched: false });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Approved },
      { attempt: 2, status: PaymentStatus.Approved },
    ]);
  });

  it('answers a repeat of an earlier approval with its attempt while a retry is open', async () => {
    const harness = new NoticeHarness();
    await harness.record.execute(harness.approved(1, 'gateway-1'));
    await harness.anAttempt(2, PaymentStatus.Requested);

    const repeat = await harness.record.execute(
      harness.approved(3, 'gateway-1'),
    );

    expect(repeat).toEqual({ attempt: 1, unmatched: false });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Approved },
      { attempt: 2, status: PaymentStatus.Requested },
    ]);
  });

  it('answers an approval with the approved latest attempt recorded without a reference', async () => {
    const harness = new NoticeHarness();
    await harness.anAttempt(1, PaymentStatus.Approved);

    const notice = await harness.record.execute(
      harness.approved(2, 'gateway-1'),
    );

    expect(notice).toEqual({ attempt: 1, unmatched: false });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Approved },
    ]);
  });

  it('answers an approval without a reference with the approved latest attempt, not as another charge', async () => {
    const harness = new NoticeHarness();
    await harness.record.execute(harness.approved(1, 'gateway-1'));

    const notice = await harness.record.execute({
      tenantId: TENANT,
      invoiceId: INVOICE,
      nextAttempt: 2,
      result: { status: PaymentStatus.Approved },
    });

    expect(notice).toEqual({ attempt: 1, unmatched: false });
    expect(harness.rows()).toEqual([
      { attempt: 1, status: PaymentStatus.Approved },
    ]);
  });

  it('does not take an approval of another tenant with the same invoice and reference as a repeat', async () => {
    const harness = new NoticeHarness();
    await harness.record.execute(harness.approved(1, 'gateway-1'));

    const notice = await harness.record.execute({
      ...harness.approved(1, 'gateway-1'),
      tenantId: OTHER_TENANT,
    });

    expect(notice).toEqual({ attempt: 1, unmatched: true });
    expect(harness.attempts.all()).toHaveLength(2);
  });

  it('refuses a notice for an attempt that is not one of the invoice', async () => {
    const harness = new NoticeHarness();

    await expect(
      harness.record.execute(harness.declined(1, 'unknown')),
    ).rejects.toMatchObject({ code: BillingErrorCode.InvoiceNotFound });
    expect(harness.rows()).toEqual([]);
  });
});
