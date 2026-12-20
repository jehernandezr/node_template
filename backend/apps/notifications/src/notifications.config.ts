import { z } from 'zod';
import {
  DeployEnvironment,
  EnvironmentAllowance,
  envNumber,
  secret,
  serviceConfigSchema,
} from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';
import { NotificationsDefaults } from './shared/constants/notifications-defaults.constants.ts';
import { EmailSenderKind } from './shared/enums/email-sender-kind.enum.ts';
import { PushSenderKind } from './shared/enums/push-sender-kind.enum.ts';
import { SmsSenderKind } from './shared/enums/sms-sender-kind.enum.ts';

/** Outside `local`, email goes out through SES only; `memory` keeps it in the process. */
const EMAIL_SENDER = new EnvironmentAllowance<EmailSenderKind>(
  'NOTIFICATIONS_EMAIL_SENDER',
  {
    [DeployEnvironment.Dev]: [EmailSenderKind.Ses],
    [DeployEnvironment.Staging]: [EmailSenderKind.Ses],
    [DeployEnvironment.Prod]: [EmailSenderKind.Ses],
  },
);

/**
 * `dev` may still keep pushes in memory; every environment sends through APNs, FCM and Web Push once their accounts
 * exist, and skips pushes with `none` until then.
 */
const PUSH_SENDER = new EnvironmentAllowance<PushSenderKind>(
  'NOTIFICATIONS_PUSH_SENDER',
  {
    [DeployEnvironment.Dev]: [
      PushSenderKind.Memory,
      PushSenderKind.None,
      PushSenderKind.Providers,
    ],
    [DeployEnvironment.Staging]: [
      PushSenderKind.None,
      PushSenderKind.Providers,
    ],
    [DeployEnvironment.Prod]: [PushSenderKind.None, PushSenderKind.Providers],
  },
);

/** Keys that only work together: each provider is configured whole or not at all. */
const PUSH_PROVIDER_KEYS = {
  APNs: [
    'NOTIFICATIONS_APNS_KEY',
    'NOTIFICATIONS_APNS_KEY_ID',
    'NOTIFICATIONS_APNS_TEAM_ID',
    'NOTIFICATIONS_APNS_TOPIC',
  ],
  FCM: ['NOTIFICATIONS_FCM_SERVICE_ACCOUNT'],
  'Web Push': [
    'NOTIFICATIONS_WEB_PUSH_VAPID_KEY',
    'NOTIFICATIONS_WEB_PUSH_SUBJECT',
  ],
} as const;

/** `dev` may keep SMS in memory to spare the cost; `staging` and `prod` send them through SNS. */
const SMS_SENDER = new EnvironmentAllowance<SmsSenderKind>(
  'NOTIFICATIONS_SMS_SENDER',
  {
    [DeployEnvironment.Dev]: [SmsSenderKind.Memory, SmsSenderKind.Sns],
    [DeployEnvironment.Staging]: [SmsSenderKind.Sns],
    [DeployEnvironment.Prod]: [SmsSenderKind.Sns],
  },
);

/** Notifications configuration. The libraries read their own (database, Valkey, auth, real time) through their section. */
export const notificationsConfigSchema = serviceConfigSchema
  .extend({
    ...internalHttpConfigSchema.shape,
    NOTIFICATIONS_EMAIL_SENDER: z
      .enum(EmailSenderKind)
      .default(EmailSenderKind.Memory),
    NOTIFICATIONS_FROM_ADDRESS: z.email(),
    /** Hash of the recipients in `email_messages` and in the suppression list: the email address is never stored. */
    NOTIFICATIONS_EMAIL_PEPPER: secret({ minLength: 32 }),
    NOTIFICATIONS_PUSH_SENDER: z
      .enum(PushSenderKind)
      .default(PushSenderKind.Memory),
    /** APNs token key (`.p8`, PEM) that signs the provider tokens of iOS and macOS pushes. */
    NOTIFICATIONS_APNS_KEY: secret({ minLength: 64 }).optional(),
    NOTIFICATIONS_APNS_KEY_ID: z.string().length(10).optional(),
    NOTIFICATIONS_APNS_TEAM_ID: z.string().length(10).optional(),
    /** Bundle id of the app the pushes go to. */
    NOTIFICATIONS_APNS_TOPIC: z.string().min(1).optional(),
    /** `https://api.sandbox.push.apple.com` for development builds of the app. */
    NOTIFICATIONS_APNS_URL: z.url().default(NotificationsDefaults.apnsUrl),
    /** Firebase service account JSON with `project_id`, `client_email` and `private_key`, for Android pushes. */
    NOTIFICATIONS_FCM_SERVICE_ACCOUNT: secret({ minLength: 64 }).optional(),
    /** VAPID private key: the P-256 scalar in base64url (43 characters). The public key derives from it. */
    NOTIFICATIONS_WEB_PUSH_VAPID_KEY: secret({
      minLength: 43,
      maxLength: 43,
    }).optional(),
    /** Contact the push services may use, `mailto:` or `https:`. */
    NOTIFICATIONS_WEB_PUSH_SUBJECT: z
      .string()
      .regex(/^(mailto:|https:)/)
      .optional(),
    NOTIFICATIONS_SMS_SENDER: z
      .enum(SmsSenderKind)
      .default(SmsSenderKind.Memory),
    NOTIFICATIONS_INBOX_RETENTION_DAYS: envNumber({ min: 1 }).default(
      NotificationsDefaults.inboxRetentionDays,
    ),
    /** Days an erased user stays restorable before the purge deletes its notifications, preferences and deliveries. */
    NOTIFICATIONS_ERASURE_GRACE_DAYS: envNumber({ min: 1 }).default(
      NotificationsDefaults.erasureGraceDays,
    ),
  })
  .superRefine((config, ctx) => {
    EMAIL_SENDER.check(
      config.DEPLOY_ENVIRONMENT,
      config.NOTIFICATIONS_EMAIL_SENDER,
      ctx,
    );
    PUSH_SENDER.check(
      config.DEPLOY_ENVIRONMENT,
      config.NOTIFICATIONS_PUSH_SENDER,
      ctx,
    );
    SMS_SENDER.check(
      config.DEPLOY_ENVIRONMENT,
      config.NOTIFICATIONS_SMS_SENDER,
      ctx,
    );
    const providers = Object.entries(PUSH_PROVIDER_KEYS).filter(
      ([provider, keys]) => {
        const missing = keys.filter((key) => config[key] === undefined);
        if (missing.length > 0 && missing.length < keys.length) {
          ctx.addIssue({
            code: 'custom',
            path: [missing[0] as string],
            message: `${provider} needs ${keys.join(', ')} together`,
          });
        }
        return missing.length === 0;
      },
    );
    if (
      config.NOTIFICATIONS_PUSH_SENDER === PushSenderKind.Providers &&
      providers.length === 0
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['NOTIFICATIONS_PUSH_SENDER'],
        message: 'providers needs the keys of APNs, FCM or Web Push',
      });
    }
  });

export type NotificationsConfig = z.output<typeof notificationsConfigSchema>;
