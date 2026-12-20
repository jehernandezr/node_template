import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { DeployEnvironment, type ConfigEnv } from '@platform/config';
import { EmailSenderKind } from '../shared/enums/email-sender-kind.enum.ts';
import { PushSenderKind } from '../shared/enums/push-sender-kind.enum.ts';
import { SmsSenderKind } from '../shared/enums/sms-sender-kind.enum.ts';
import { notificationsConfigSchema } from '../notifications.config.ts';

const environment = (values: ConfigEnv): ConfigEnv => ({
  SERVICE_NAME: 'notifications',
  NOTIFICATIONS_FROM_ADDRESS: 'no-reply@notifications.test',
  NOTIFICATIONS_EMAIL_PEPPER: randomBytes(32).toString('base64url'),
  INTERNAL_API_SHARED_SECRET: randomBytes(32).toString('base64url'),
  ...values,
});

const issues = (values: ConfigEnv): string[] => {
  const result = notificationsConfigSchema.safeParse(environment(values));
  return result.success
    ? []
    : result.error.issues.map((issue) => String(issue.path[0]));
};

const deployed = (
  deployEnvironment: DeployEnvironment,
  values: ConfigEnv,
): ConfigEnv => ({
  DEPLOY_ENVIRONMENT: deployEnvironment,
  NOTIFICATIONS_EMAIL_SENDER: EmailSenderKind.Ses,
  NOTIFICATIONS_PUSH_SENDER: PushSenderKind.None,
  NOTIFICATIONS_SMS_SENDER: SmsSenderKind.Sns,
  ...values,
});

describe('notificationsConfigSchema', () => {
  it('accepts every sender locally', () => {
    for (const sender of Object.values(EmailSenderKind)) {
      expect(
        issues({
          NOTIFICATIONS_EMAIL_SENDER: sender,
          NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Memory,
        }),
      ).toEqual([]);
    }
  });

  it.each([
    DeployEnvironment.Dev,
    DeployEnvironment.Staging,
    DeployEnvironment.Prod,
  ])('sends email only through SES in %s', (deployEnvironment) => {
    expect(
      issues(
        deployed(deployEnvironment, {
          NOTIFICATIONS_EMAIL_SENDER: EmailSenderKind.Memory,
        }),
      ),
    ).toEqual(['NOTIFICATIONS_EMAIL_SENDER']);
    expect(issues(deployed(deployEnvironment, {}))).toEqual([]);
  });

  it('keeps pushes in memory or skips them in dev', () => {
    for (const sender of [PushSenderKind.Memory, PushSenderKind.None]) {
      expect(
        issues(
          deployed(DeployEnvironment.Dev, {
            NOTIFICATIONS_PUSH_SENDER: sender,
          }),
        ),
      ).toEqual([]);
    }
  });

  it.each([DeployEnvironment.Staging, DeployEnvironment.Prod])(
    'skips every push in %s',
    (deployEnvironment) => {
      expect(
        issues(
          deployed(deployEnvironment, {
            NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Memory,
          }),
        ),
      ).toEqual(['NOTIFICATIONS_PUSH_SENDER']);
    },
  );

  it('keeps SMS in memory or sends them through SNS in dev', () => {
    for (const sender of Object.values(SmsSenderKind)) {
      expect(
        issues(
          deployed(DeployEnvironment.Dev, { NOTIFICATIONS_SMS_SENDER: sender }),
        ),
      ).toEqual([]);
    }
  });

  it.each([DeployEnvironment.Staging, DeployEnvironment.Prod])(
    'sends SMS only through SNS in %s',
    (deployEnvironment) => {
      expect(
        issues(
          deployed(deployEnvironment, {
            NOTIFICATIONS_SMS_SENDER: SmsSenderKind.Memory,
          }),
        ),
      ).toEqual(['NOTIFICATIONS_SMS_SENDER']);
    },
  );

  describe('push providers', () => {
    const webPush = {
      NOTIFICATIONS_WEB_PUSH_VAPID_KEY: randomBytes(32).toString('base64url'),
      NOTIFICATIONS_WEB_PUSH_SUBJECT: 'mailto:ops@notifications.test',
    };
    const apns = {
      NOTIFICATIONS_APNS_KEY: generateKeyPairSync('ec', {
        namedCurve: 'P-256',
      })
        .privateKey.export({ type: 'pkcs8', format: 'pem' })
        .toString(),
      NOTIFICATIONS_APNS_KEY_ID: 'ABCDE12345',
      NOTIFICATIONS_APNS_TEAM_ID: 'TEAM123456',
      NOTIFICATIONS_APNS_TOPIC: 'com.example.app',
    };

    it.each([
      DeployEnvironment.Dev,
      DeployEnvironment.Staging,
      DeployEnvironment.Prod,
    ])('sends through the providers in %s', (deployEnvironment) => {
      expect(
        issues(
          deployed(deployEnvironment, {
            NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Providers,
            ...webPush,
            ...apns,
          }),
        ),
      ).toEqual([]);
    });

    it('needs the keys of at least one provider', () => {
      expect(
        issues({ NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Providers }),
      ).toEqual(['NOTIFICATIONS_PUSH_SENDER']);
    });

    it('refuses a provider configured in part', () => {
      expect(
        issues({
          NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Providers,
          ...webPush,
          NOTIFICATIONS_APNS_KEY: apns.NOTIFICATIONS_APNS_KEY,
        }),
      ).toEqual(['NOTIFICATIONS_APNS_KEY_ID']);
    });
  });
});
