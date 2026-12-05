import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { BillingErrorCode } from '@contracts/billing';
import { Clock, IdGenerator } from '@platform/kernel';
import { BillingError } from '../../../../shared/errors/billing.error.js';
import {
  OPEN_PAYMENT_STATUSES,
  type PaymentAttempt,
} from '../../domain/payment-attempt.js';
import { PaymentAttempts } from '../../domain/ports/payment-attempts.js';
import { PaymentStatus } from '../../domain/payment-status.enum.js';
import type { PaymentNotice, RecordedNotice } from '../payments.facade.js';

/**
 * Records what the provider reported later through its webhook on the attempt the notice refers to, never on the one
 * that is due when the notice arrives: a repeated notice, or the webhook of a decline the job already recorded, does
 * not count as a new decline nor use up a retry. The attempt is the one named by `attemptId`; without it, the latest
 * one if it is still open or already has that same result, and if there is none the charge did not come from billing
 * and a new, already resolved attempt is recorded. An approval without `attemptId` is first matched by its reference:
 * if an approved attempt of the invoice carries it, the notice is a repeat of that attempt, whichever came after it.
 * Otherwise, if the approved latest attempt carries a different reference, the notice is another charge, recorded as
 * the attempt after it. A notice that contradicts a resolved attempt is refused and every attempt stays as it was.
 */
@Injectable()
export class RecordPaymentResultUseCase {
  constructor(
    private readonly attempts: PaymentAttempts,
    private readonly shard: ShardScopes,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Records the notice on its attempt.
   * @param notice Notice from the provider.
   * @returns The attempt the notice belongs to, and whether it was recorded as a new one.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND` if `attemptId` is not an attempt of the invoice, or
   *   `BILLING.INVOICE.INVALID_STATE` if the notice contradicts the result already recorded for its attempt or the
   *   attempt it would take is open on behalf of another charge.
   */
  execute(notice: PaymentNotice): Promise<RecordedNotice> {
    return this.shard.inTenantShard(notice.tenantId, async () => {
      const repeated = await this.approvedWithReference(notice);
      if (repeated !== undefined) {
        return { attempt: repeated.attempt, unmatched: false };
      }
      const target = await this.targetOf(notice);
      if (target !== undefined && OPEN_PAYMENT_STATUSES.has(target.status)) {
        await this.attempts.resolve(target.id, notice.result);
        return { attempt: target.attempt, unmatched: false };
      }
      if (target !== undefined && notice.attemptId !== undefined) {
        return RecordPaymentResultUseCase.matching(target, notice);
      }
      if (
        target !== undefined &&
        RecordPaymentResultUseCase.anotherCharge(target, notice)
      ) {
        return this.recordUnmatched(notice, target.attempt + 1);
      }
      if (target !== undefined && target.status === notice.result.status) {
        return { attempt: target.attempt, unmatched: false };
      }
      return this.recordUnmatched(notice, notice.nextAttempt);
    });
  }

  private async targetOf(
    notice: PaymentNotice,
  ): Promise<PaymentAttempt | undefined> {
    if (notice.attemptId === undefined) {
      return this.attempts.latest(notice.invoiceId);
    }
    const attempt = await this.attempts.findById(
      notice.invoiceId,
      notice.attemptId,
    );
    if (attempt === undefined) {
      throw new BillingError(BillingErrorCode.InvoiceNotFound, {
        attemptId: notice.attemptId,
      });
    }
    return attempt;
  }

  private async approvedWithReference(
    notice: PaymentNotice,
  ): Promise<PaymentAttempt | undefined> {
    const { status, reference } = notice.result;
    if (
      notice.attemptId !== undefined ||
      status !== PaymentStatus.Approved ||
      reference === undefined
    ) {
      return undefined;
    }
    return this.attempts.findApproved(notice.invoiceId, reference);
  }

  private async recordUnmatched(
    notice: PaymentNotice,
    attempt: number,
  ): Promise<RecordedNotice> {
    const recorded = await this.attempts.reserve({
      id: this.ids.next().toString(),
      invoiceId: notice.invoiceId,
      attempt,
      requestedAt: this.clock.now(),
      ...notice.result,
    });
    if (recorded) {
      return { attempt, unmatched: true };
    }
    const existing = await this.attempts.find(notice.invoiceId, attempt);
    if (existing === undefined) {
      throw new BillingError(BillingErrorCode.InvoiceInvalidState, {
        attempt,
      });
    }
    return RecordPaymentResultUseCase.matching(existing, notice);
  }

  private static anotherCharge(
    latest: PaymentAttempt,
    notice: PaymentNotice,
  ): boolean {
    return (
      notice.attemptId === undefined &&
      notice.result.status === PaymentStatus.Approved &&
      latest.status === PaymentStatus.Approved &&
      latest.reference !== undefined &&
      notice.result.reference !== undefined &&
      latest.reference !== notice.result.reference
    );
  }

  private static matching(
    attempt: PaymentAttempt,
    notice: PaymentNotice,
  ): RecordedNotice {
    if (attempt.status !== notice.result.status) {
      throw new BillingError(BillingErrorCode.InvoiceInvalidState, {
        attemptId: attempt.id,
        recorded: attempt.status,
        reported: notice.result.status,
      });
    }
    return { attempt: attempt.attempt, unmatched: false };
  }
}
