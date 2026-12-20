/** `PushSender` adapter chosen by `NOTIFICATIONS_PUSH_SENDER`. */
export enum PushSenderKind {
  Memory = 'memory',
  /** Delivers nothing: every push is recorded as skipped. */
  None = 'none',
  /** APNs for iOS and macOS, FCM for Android and Web Push for browsers, each one when its keys are configured. */
  Providers = 'providers',
}
