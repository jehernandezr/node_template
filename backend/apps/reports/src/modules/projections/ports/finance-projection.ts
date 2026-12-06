import type { Currency, InvoiceStatus } from '@contracts/billing';
import type {
  NotificationChannel,
  NotificationType,
} from '@contracts/notifications';
import type {
  DeliveryPoint,
  InvoicePoint,
} from '../domain/projection-points.js';
import type { BucketedRange } from '../domain/report-range.js';

/** What is known about an invoice from its events; what an event does not carry does not erase what is already known. */
export interface InvoiceProjectionChange {
  readonly invoiceId: string;
  readonly status: InvoiceStatus;
  /** `InvoiceProgress.rankOf(status)`: decides whether the change advances the invoice. */
  readonly progress: number;
  readonly number: string;
  readonly currency: Currency;
  readonly totalMinor: number;
  readonly issuedAt?: Date;
  readonly paidAt?: Date;
  readonly failedAt?: Date;
}

/** A created notification and the channels it went out through. */
export interface DeliveryProjectionChange {
  readonly notificationId: string;
  readonly type: NotificationType;
  readonly channels: readonly NotificationChannel[];
  readonly createdAt: Date;
}

/** Invoice and delivery projections of the tenant of the request context. */
export abstract class FinanceProjection {
  /**
   * Applies an invoice change without going backwards.
   * @param change Invoice change.
   */
  abstract applyInvoice(change: InvoiceProjectionChange): Promise<void>;
  /**
   * Applies a notification delivery.
   * @param change Delivery change.
   */
  abstract applyDelivery(change: DeliveryProjectionChange): Promise<void>;
  /**
   * Sums the invoices per bucket.
   * @param range Report range with its bucket.
   * @returns One point per bucket.
   */
  abstract invoices(range: BucketedRange): Promise<readonly InvoicePoint[]>;
  /**
   * Counts the deliveries per bucket.
   * @param range Report range with its bucket.
   * @returns One point per bucket.
   */
  abstract deliveries(range: BucketedRange): Promise<readonly DeliveryPoint[]>;
}
