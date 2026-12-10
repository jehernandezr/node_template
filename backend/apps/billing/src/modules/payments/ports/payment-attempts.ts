import type { PaymentAttempt } from '../domain/payment-attempt.ts';
import type { PaymentResult } from './payment-provider.ts';

/** Charge attempt log of the tenant of the request context. */
export abstract class PaymentAttempts {
  /**
   * Records the attempt as `Requested`, in its own transaction, before requesting the charge.
   * @param attempt Attempt to record, with its id and its number within the invoice.
   * @returns `false` if that attempt number was already recorded: another run reserved it and owns the charge.
   */
  abstract reserve(attempt: PaymentAttempt): Promise<boolean>;

  /**
   * Finds an attempt by its number within the invoice.
   * @param invoiceId Invoice of the attempt.
   * @param attempt Attempt number, starting at 1.
   * @returns The attempt, or `null` if it was never recorded.
   */
  abstract find(
    invoiceId: string,
    attempt: number,
  ): Promise<PaymentAttempt | null>;

  /**
   * Finds an attempt by the id that traveled to the provider as the idempotency key.
   * @param invoiceId Invoice the attempt must belong to.
   * @param id Attempt id.
   * @returns The attempt, or `null` if it does not exist or belongs to another invoice.
   */
  abstract findById(
    invoiceId: string,
    id: string,
  ): Promise<PaymentAttempt | null>;

  /**
   * Finds the approved attempt of the invoice that carries the provider reference of its charge.
   * @param invoiceId Invoice of the attempt.
   * @param reference Provider reference of the charge.
   * @returns The attempt, or `null` if no approved attempt of the invoice carries that reference.
   */
  abstract findApproved(
    invoiceId: string,
    reference: string,
  ): Promise<PaymentAttempt | null>;

  /**
   * Returns the invoice attempt with the highest number: the only one that can still be open.
   * @param invoiceId Invoice of the attempts.
   * @returns The last attempt, or `null` if the invoice was never charged.
   */
  abstract latest(invoiceId: string): Promise<PaymentAttempt | null>;

  /**
   * Stores the response of a still open attempt (`Requested` or `Pending`); a resolved one does not change.
   * @param id Attempt id.
   * @param result Provider response, with its reference or its reason.
   */
  abstract resolve(id: string, result: PaymentResult): Promise<void>;
}
