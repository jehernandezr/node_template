import { PushReceiptKind } from './push-receipt-kind.enum.ts';

/** Answer of a provider for one device. */
export type PushReceipt =
  | { readonly kind: PushReceiptKind.Sent; readonly providerId: string }
  | { readonly kind: PushReceiptKind.Skipped }
  | { readonly kind: PushReceiptKind.Unregistered };

/** Builds the receipts the senders return. */
export const PushReceipts = {
  /**
   * The provider accepted the push.
   * @param providerId Id the provider gave the send.
   * @returns A sent receipt.
   */
  sent: (providerId: string): PushReceipt => ({
    kind: PushReceiptKind.Sent,
    providerId,
  }),
  skipped: { kind: PushReceiptKind.Skipped } as PushReceipt,
  unregistered: { kind: PushReceiptKind.Unregistered } as PushReceipt,
} as const;
