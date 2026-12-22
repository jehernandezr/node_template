import type { Decimal } from '@platform/kernel';

/** One record to reconcile: a signed amount in a currency, on a date, with the reference and counterparty both sides may carry. */
export interface Movement {
  readonly movementId: string;
  readonly amount: Decimal;
  readonly currency: string;
  readonly date: Date;
  readonly reference: string | null;
  readonly counterparty: string | null;
}
