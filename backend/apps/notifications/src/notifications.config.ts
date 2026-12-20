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

/** `dev` may still keep pushes in memory; `staging` and `prod` skip them until a real provider lands. */
const PUSH_SENDER = new EnvironmentAllowance<PushSenderKind>(
  'NOTIFICATIONS_PUSH_SENDER',
  {
    [DeployEnvironment.Dev]: [PushSenderKind.Memory, PushSenderKind.None],
    [DeployEnvironment.Staging]: [PushSenderKind.None],
    [DeployEnvironment.Prod]: [PushSenderKind.None],
  },
);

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
  });

export type NotificationsConfig = z.output<typeof notificationsConfigSchema>;
