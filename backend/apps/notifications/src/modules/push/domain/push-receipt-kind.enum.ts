/** What a provider answered for one device. */
export enum PushReceiptKind {
  /** The provider accepted the push. */
  Sent = 'sent',
  /** Nothing was sent: the sender delivers nothing or no provider serves the platform. */
  Skipped = 'skipped',
  /** The provider no longer knows the device token, so identity drops it. */
  Unregistered = 'unregistered',
}
