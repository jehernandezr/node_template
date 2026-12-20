/** notifications default values. */
export const NotificationsDefaults = {
  inboxRetentionDays: 90,
  erasureGraceDays: 7,
  pageSize: 20,
  /** Attempts of an email or push delivery before giving it up as lost. */
  maxDeliveryAttempts: 5,
  defaultLocale: 'es',
  /** Without saved preferences there are no quiet hours. */
  quietStart: '00:00',
  quietEnd: '00:00',
  timezone: 'UTC',
  apnsUrl: 'https://api.push.apple.com',
  fcmUrl: 'https://fcm.googleapis.com',
  /** Wait for a push provider before the delivery fails and is retried. */
  pushTimeoutMs: 10_000,
  /** How long a push service keeps a Web Push for a browser that is offline. */
  webPushTtlSeconds: 86_400,
  /** Hosts of the browsers' push services: a subscription pointing elsewhere is dropped instead of called. */
  webPushHosts: [
    'fcm.googleapis.com',
    'push.services.mozilla.com',
    'notify.windows.com',
    'push.apple.com',
  ],
} as const;
