import type { ShardScope } from '@platform/persistence';
import {
  OPEN_PAYMENT_STATUSES,
  type PaymentAttempt,
} from '../../modules/payments/domain/payment-attempt.js';
import { PaymentAttempts } from '../../modules/payments/domain/ports/payment-attempts.js';
import type { PaymentResult } from '../../modules/payments/domain/ports/payment-provider.js';
import { PaymentStatus } from '../../modules/payments/domain/payment-status.enum.js';

/** A row of the table: the attempt and the tenant it belongs to. */
interface TenantRow {
  readonly tenantId: string;
  readonly attempt: PaymentAttempt;
}

/**
 * In-memory `PaymentAttempts` with the same unique key per tenant, invoice and attempt number as the table. Like the
 * TypeORM repository, every read and write takes the tenant of the current shard scope and sees only its rows.
 */
export class InMemoryPaymentAttempts extends PaymentAttempts {
  protected readonly rows = new Map<string, TenantRow>();

  /** @param scope Shard scope whose tenant every call reads, as the TypeORM repository does. */
  constructor(private readonly scope: ShardScope) {
    super();
  }

  override async reserve(attempt: PaymentAttempt): Promise<boolean> {
    const tenantId = this.tenantId();
    const key = InMemoryPaymentAttempts.keyOf(
      tenantId,
      attempt.invoiceId,
      attempt.attempt,
    );
    if (this.rows.has(key)) {
      return false;
    }
    this.rows.set(key, { tenantId, attempt });
    return true;
  }

  override async find(
    invoiceId: string,
    attempt: number,
  ): Promise<PaymentAttempt | undefined> {
    return this.rows.get(
      InMemoryPaymentAttempts.keyOf(this.tenantId(), invoiceId, attempt),
    )?.attempt;
  }

  override async findById(
    invoiceId: string,
    id: string,
  ): Promise<PaymentAttempt | undefined> {
    return this.ofTenant().find(
      (row) => row.id === id && row.invoiceId === invoiceId,
    );
  }

  override async findApproved(
    invoiceId: string,
    reference: string,
  ): Promise<PaymentAttempt | undefined> {
    return this.ofTenant()
      .sort((left, right) => left.attempt - right.attempt)
      .find(
        (row) =>
          row.invoiceId === invoiceId &&
          row.status === PaymentStatus.Approved &&
          row.reference === reference,
      );
  }

  override async latest(
    invoiceId: string,
  ): Promise<PaymentAttempt | undefined> {
    return this.ofTenant()
      .filter((row) => row.invoiceId === invoiceId)
      .reduce<PaymentAttempt | undefined>(
        (last, row) =>
          last === undefined || row.attempt > last.attempt ? row : last,
        undefined,
      );
  }

  override async resolve(id: string, result: PaymentResult): Promise<void> {
    const tenantId = this.tenantId();
    for (const [key, row] of this.rows) {
      if (
        row.tenantId === tenantId &&
        row.attempt.id === id &&
        OPEN_PAYMENT_STATUSES.has(row.attempt.status)
      ) {
        this.rows.set(key, {
          tenantId,
          attempt: { ...row.attempt, ...result },
        });
      }
    }
  }

  /**
   * Every attempt recorded, of every tenant, for the assertions of a test.
   * @returns The attempts in the order they were recorded.
   */
  all(): readonly PaymentAttempt[] {
    return [...this.rows.values()].map((row) => row.attempt);
  }

  private ofTenant(): PaymentAttempt[] {
    const tenantId = this.tenantId();
    return [...this.rows.values()]
      .filter((row) => row.tenantId === tenantId)
      .map((row) => row.attempt);
  }

  private tenantId(): string {
    const tenantId = this.scope.current()?.tenantId;
    if (tenantId === undefined) {
      throw new Error('A tenant shard scope is required');
    }
    return tenantId;
  }

  private static keyOf(
    tenantId: string,
    invoiceId: string,
    attempt: number,
  ): string {
    return `${tenantId}:${invoiceId}:${String(attempt)}`;
  }
}

/** The log of a process that crashes right after charging: the first provider response is not recorded. */
export class CrashingAfterChargeAttempts extends InMemoryPaymentAttempts {
  private crashed = false;

  override async resolve(id: string, result: PaymentResult): Promise<void> {
    if (!this.crashed) {
      this.crashed = true;
      throw new Error('process died before recording the charge');
    }
    await super.resolve(id, result);
  }
}
