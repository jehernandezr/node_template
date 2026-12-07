import {
  EmailTemplate,
  EraseNotificationsUserDataCall,
  RestoreNotificationsUserDataCall,
  NotificationChannel,
  NotificationFrameType,
  NotificationsErrorCode,
  NotificationsTenantDirectoryCalls,
  NotificationType,
  NotifyUserCall,
  WithdrawNotificationCall,
  SendEmailCall,
  TemplateParameter,
} from '@contracts/notifications';
import { IdentityEvent, RevocationScope } from '@contracts/identity';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { DispatchOutcome, MessageDispatcher } from '@platform/messaging';
import { EnvelopeBuilder, Eventually } from '@platform/messaging/test-utils';
import { UserErasures } from '@platform/persistence';
import { CallOutcomeKind } from '@platform/primitives';
import {
  ProvisionedService,
  TenantIsolationCoverage,
} from '@platform/service/test-utils';
import { TenantStatus } from '@platform/sharding';
import { TenantDirectoryRehearsal } from '@platform/tenant-move/test-utils';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { SseTestClient } from '@platform/realtime/test-utils';
import { RetryDeliveriesJob } from '../modules/dispatch/handlers/retry-deliveries.job.ts';
import { DeliveryStatus } from '../modules/dispatch/domain/delivery.ts';
import { DeliveryRepository } from '../modules/dispatch/ports/delivery.repository.ts';
import { SendEmailUseCase } from '../modules/email/application/send-email.use-case.ts';
import {
  EmailLedger,
  EmailReservationKind,
  EmailStatus,
} from '../modules/email/ports/email-ledger.ts';
import { PurgeReadNotificationsJob } from '../modules/inbox/handlers/purge-read-notifications.job.ts';
import { PurgeErasedUsersJob } from '../modules/privacy/handlers/purge-erased-users.job.ts';
import { NotificationsTestApp } from './utils/index.ts';

const ANA = {
  userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
  tenantId: NotificationsTestApp.TENANT_A,
  email: 'ana@example.com',
};
const BEA = {
  userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b02',
  tenantId: NotificationsTestApp.TENANT_B,
  email: 'bea@example.com',
  locale: 'en',
};
const STREAM = '/v1/notifications/stream';

new ContainerRuntime(process.env).describeIfAvailable(
  'notifications on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new NotificationsTestApp();
    let notificationSeq = 0;

    beforeAll(async () => {
      await app.start();
    });

    afterAll(async () => {
      await app.stop();
    });

    const notify = (
      member: { userId: string; tenantId: string },
      reference: string,
    ) => {
      notificationSeq += 1;
      return app.internal().invoke(NotifyUserCall, {
        notificationId: `0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9d${String(notificationSeq).padStart(2, '0')}`,
        user: { userId: member.userId, homeTenantId: member.tenantId },
        tenantId: member.tenantId,
        type: NotificationType.InvoiceIssued,
        parameters: [{ name: TemplateParameter.Reference, value: reference }],
      });
    };

    const rowsIn = (shard: 0 | 1, sql: string) =>
      app.servers.shards()[shard].rows(sql);

    it('gives every table with tenant rows on its shards row security or an exemption', async () => {
      const coverage = new TenantIsolationCoverage();

      for (const shard of app.servers.shards()) {
        await expect(coverage.gaps(shard)).resolves.toEqual([]);
      }
    });

    it('keeps preferences in the home shard of each user and rejects quiet hours without a valid zone', async () => {
      const ana = await app.clientOf(ANA);
      const bea = await app.clientOf(BEA);
      const preferences = {
        enabled: [
          {
            type: NotificationType.TaskUpdated,
            channels: [NotificationChannel.Email],
          },
        ],
        quietStart: '22:00',
        quietEnd: '07:00',
        timezone: 'America/Bogota',
      };

      expect(
        (await ana.put('/v1/notification-preferences', { body: preferences }))
          .status,
      ).toBe(204);
      const invalid = await bea.put('/v1/notification-preferences', {
        body: { ...preferences, timezone: 'Mars/Olympus' },
      });

      expect((await ana.get('/v1/notification-preferences')).body).toEqual(
        preferences,
      );
      expect(invalid.status).toBe(400);
      expect(invalid.body).toMatchObject({
        code: NotificationsErrorCode.PreferencesInvalidQuietHours,
      });
      await expect(
        rowsIn(
          0,
          `SELECT 1 FROM notification_preferences WHERE user_id = '${ANA.userId}'`,
        ),
      ).resolves.toHaveLength(1);
      await expect(
        rowsIn(
          1,
          `SELECT 1 FROM notification_preferences WHERE user_id = '${ANA.userId}'`,
        ),
      ).resolves.toHaveLength(0);
    });

    it('stores a notification in the inbox of its user, mails it and lets the user read it', async () => {
      const bea = await app.clientOf(BEA);

      const outcome = await notify(BEA, 'F-0042');
      const inbox = await bea.get('/v1/notifications');
      const [notification] = (
        inbox.body as { items: Array<{ id: string; title: string }> }
      ).items;
      const unreadBefore = await bea.get('/v1/notifications/unread-count');
      await bea.post(`/v1/notifications/${String(notification?.id)}/read`);
      const unreadAfter = await bea.get('/v1/notifications/unread-count');

      expect(outcome).toMatchObject({ kind: CallOutcomeKind.Success });
      expect(notification?.title).toBe('Invoice issued');
      expect(unreadBefore.body).toEqual({ count: 1 });
      expect(unreadAfter.body).toEqual({ count: 0 });
      await expect(
        rowsIn(
          1,
          `SELECT 1 FROM notifications WHERE user_id = '${BEA.userId}'`,
        ),
      ).resolves.toHaveLength(1);
      await app.mailpit.waitForMailTo(BEA.email, 10_000);
      await expect(app.mailpit.received()).resolves.toContainEqual(
        expect.objectContaining({
          from: NotificationsTestApp.FROM,
          to: BEA.email,
          subject: 'Invoice issued',
          text: expect.stringContaining('Invoice F-0042 was issued.'),
        }),
      );
    });

    it('streams new notifications over SSE and resumes after a cut without losing any', async () => {
      const token = await app.tokenOf(ANA);
      const first = new SseTestClient();
      await first.open(`${app.baseUrl()}${STREAM}`, {
        Authorization: `Bearer ${token}`,
      });
      await notify(ANA, 'F-0100');
      await Eventually.until(
        () =>
          first.frames.some(
            (frame) => frame.type === NotificationFrameType.Notification,
          ),
        10_000,
      );
      const lastSeen = first.lastEventId();
      first.close();

      await notify(ANA, 'F-0101');
      const resumed = new SseTestClient();
      await resumed.open(`${app.baseUrl()}${STREAM}`, {
        Authorization: `Bearer ${token}`,
        'Last-Event-ID': String(lastSeen),
      });
      await Eventually.until(
        () =>
          resumed.frames.some(
            (frame) => frame.type === NotificationFrameType.Notification,
          ),
        10_000,
      );
      resumed.close();

      expect(
        resumed.frames.filter(
          (frame) => frame.type === NotificationFrameType.Notification,
        ),
      ).toEqual([
        expect.objectContaining({
          data: expect.objectContaining({
            body: expect.stringContaining('F-0101'),
          }),
        }),
      ]);
    });

    it('sends a transactional email asked by another service once per message id', async () => {
      const input = {
        messageId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e51',
        template: EmailTemplate.MfaCode,
        to: 'codigo@example.com',
        locale: 'es',
        parameters: [{ name: TemplateParameter.Code, value: '482913' }],
      };

      const first = await app.internal().invoke(SendEmailCall, input);
      const again = await app.internal().invoke(SendEmailCall, input);
      await app.mailpit.waitForMailTo('codigo@example.com', 10_000);

      expect([first, again]).toEqual([
        {
          kind: CallOutcomeKind.Success,
          value: { messageId: input.messageId },
        },
        {
          kind: CallOutcomeKind.Success,
          value: { messageId: input.messageId },
        },
      ]);
      expect(
        (await app.mailpit.received()).filter(
          (mail) => mail.to === 'codigo@example.com',
        ),
      ).toEqual([
        expect.objectContaining({ text: expect.stringContaining('482913') }),
      ]);
    });

    it('sends one email when the same message id arrives twice at once', async () => {
      const input = {
        messageId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e52',
        template: EmailTemplate.MfaCode,
        to: 'double@example.com',
        locale: 'es',
        parameters: [{ name: TemplateParameter.Code, value: '771204' }],
      };

      await Promise.allSettled([
        app.internal().invoke(SendEmailCall, input),
        app.internal().invoke(SendEmailCall, input),
      ]);
      await app.mailpit.waitForMailTo('double@example.com', 10_000);
      const retried = await app.internal().invoke(SendEmailCall, input);

      expect(retried).toEqual({
        kind: CallOutcomeKind.Success,
        value: { messageId: input.messageId },
      });
      expect(
        (await app.mailpit.received()).filter(
          (mail) => mail.to === 'double@example.com',
        ),
      ).toHaveLength(1);
    });

    it('creates one delivery per channel and mails once when the same notification arrives twice at once', async () => {
      await app.clientOf(BEA);
      const notificationId = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f80';
      const input = {
        notificationId,
        user: { userId: BEA.userId, homeTenantId: BEA.tenantId },
        tenantId: BEA.tenantId,
        type: NotificationType.InvoiceIssued,
        parameters: [{ name: TemplateParameter.Reference, value: 'F-0600' }],
      };

      const outcomes = await Promise.all([
        app.internal().invoke(NotifyUserCall, input),
        app.internal().invoke(NotifyUserCall, input),
      ]);
      await app.mailpit.waitForMailTo(BEA.email, 10_000);

      expect(outcomes).toEqual([
        expect.objectContaining({ kind: CallOutcomeKind.Success }),
        expect.objectContaining({ kind: CallOutcomeKind.Success }),
      ]);
      await expect(
        rowsIn(
          1,
          `SELECT channel, count(*)::int AS rows FROM notification_deliveries WHERE notification_id = '${notificationId}' GROUP BY channel ORDER BY channel`,
        ),
      ).resolves.toEqual([
        { channel: NotificationChannel.Email, rows: 1 },
        { channel: NotificationChannel.InApp, rows: 1 },
        { channel: NotificationChannel.Push, rows: 1 },
      ]);
      expect(
        (await app.mailpit.received()).filter((mail) =>
          mail.text.includes('F-0600'),
        ),
      ).toHaveLength(1);
    });

    it('retries in every shard the deliveries the provider refused, mails them, and purges old read notifications', async () => {
      const carl = {
        userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b03',
        tenantId: NotificationsTestApp.TENANT_A,
        email: 'carl@example.com',
      };
      const dana = {
        userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b04',
        tenantId: NotificationsTestApp.TENANT_B,
        email: 'dana@example.com',
      };
      const waitOver = (shard: 0 | 1, userId: string) =>
        app.servers
          .shards()
          [shard].query(
            `UPDATE notification_deliveries SET next_attempt_at = now() - interval '1 minute' WHERE user_id = '${userId}' AND channel = 'email'`,
          );
      const emailStatus = (shard: 0 | 1, userId: string) =>
        rowsIn(
          shard,
          `SELECT status FROM notification_deliveries WHERE user_id = '${userId}' AND channel = 'email'`,
        );
      const mailedTo = async (address: string) =>
        (await app.mailpit.received()).filter((mail) => mail.to === address);
      const client = await app.clientOf(carl);
      await app.clientOf(dana);
      await app.mailpit.rejectRecipients();
      try {
        await notify(carl, 'F-0300');
        await notify(dana, 'F-0301');
      } finally {
        await app.mailpit.acceptRecipients();
      }
      await expect(emailStatus(0, carl.userId)).resolves.toEqual([
        { status: 'failed' },
      ]);
      await expect(emailStatus(1, dana.userId)).resolves.toEqual([
        { status: 'failed' },
      ]);
      await expect(mailedTo(carl.email)).resolves.toEqual([]);
      await waitOver(0, carl.userId);
      await waitOver(1, dana.userId);
      await client.post('/v1/notifications/read-all');
      await app.servers
        .shards()[0]
        .query(
          `UPDATE notifications SET read_at = now() - interval '400 days' WHERE user_id = '${carl.userId}'`,
        );

      await app.get(RetryDeliveriesJob).run();
      await app.get(PurgeReadNotificationsJob).run();

      await expect(emailStatus(0, carl.userId)).resolves.toEqual([
        { status: 'sent' },
      ]);
      await expect(emailStatus(1, dana.userId)).resolves.toEqual([
        { status: 'sent' },
      ]);
      await app.mailpit.waitForMailTo(carl.email, 10_000);
      await app.mailpit.waitForMailTo(dana.email, 10_000);
      await expect(mailedTo(carl.email)).resolves.toHaveLength(1);
      await expect(mailedTo(dana.email)).resolves.toHaveLength(1);
      await expect(
        rowsIn(
          0,
          `SELECT 1 FROM notifications WHERE user_id = '${carl.userId}'`,
        ),
      ).resolves.toEqual([]);
      expect((await client.get('/v1/notifications/unread-count')).body).toEqual(
        { count: 0 },
      );
    });

    it('sends nothing to an erased user, notifies it again on restore and deletes its rows after the grace period', async () => {
      const user = { userId: ANA.userId, homeTenantId: ANA.tenantId };
      await notify(ANA, 'F-0200');

      const first = await app
        .internal()
        .invoke(EraseNotificationsUserDataCall, { user });
      const again = await app
        .internal()
        .invoke(EraseNotificationsUserDataCall, { user });
      await notify(ANA, 'F-0201');

      expect(first).toMatchObject({
        kind: CallOutcomeKind.Success,
        value: { userId: ANA.userId },
      });
      expect(again).toEqual(first);
      await expect(
        rowsIn(
          0,
          `SELECT title FROM notifications WHERE user_id = '${ANA.userId}' AND body LIKE '%F-0201%'`,
        ),
      ).resolves.toEqual([]);

      await expect(
        app.internal().invoke(RestoreNotificationsUserDataCall, { user }),
      ).resolves.toMatchObject({ value: { restored: true } });
      await app
        .get(UserErasures)
        .mark(user, new Date('2020-01-01T00:00:00.000Z'));
      await app.get(PurgeErasedUsersJob).run();

      await expect(
        rowsIn(
          0,
          `SELECT 1 FROM notifications WHERE user_id = '${ANA.userId}'`,
        ),
      ).resolves.toEqual([]);
      await expect(
        rowsIn(
          0,
          `SELECT 1 FROM notification_deliveries WHERE user_id = '${ANA.userId}'`,
        ),
      ).resolves.toEqual([]);
      await expect(
        rowsIn(
          0,
          `SELECT 1 FROM user_erasures WHERE user_id = '${ANA.userId}'`,
        ),
      ).resolves.toEqual([]);
    });

    it('accepts through the dispatcher the revocation of every session of a user that comes with the tenant of origin', async () => {
      const revocation = (id: string, tenantid?: string) =>
        EnvelopeBuilder.anEnvelope({
          id,
          type: IdentityEvent.TokensRevoked,
          source: 'identity',
          ...(tenantid === undefined ? {} : { tenantid }),
          data: {
            scope: RevocationScope.User,
            subjectId: ANA.userId,
            revokedBefore: new Date().toISOString(),
          },
        });
      const dispatcher = app.get(MessageDispatcher);

      const withTenant = await dispatcher.dispatch(
        revocation('0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f81', ANA.tenantId),
        { receiveCount: 1 },
      );
      const withoutTenant = await dispatcher.dispatch(
        revocation('0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f82'),
        { receiveCount: 1 },
      );

      expect(withTenant.outcome).toBe(DispatchOutcome.Processed);
      expect(withoutTenant.outcome).toBe(DispatchOutcome.DeadLetter);
    });

    it('records the same email twice at once without a duplicate key and counts both writes', async () => {
      const ledger = app.get(EmailLedger);
      const messageId = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f71';
      const record = (status: EmailStatus) =>
        ledger.record({
          messageId,
          template: EmailTemplate.VerifyEmail,
          templateVersion: 1,
          recipientHash: 'a'.repeat(64),
          status,
        });

      await Promise.all([record(EmailStatus.Failed), record(EmailStatus.Sent)]);

      const rows = await app.servers
        .catalog()
        .rows(
          `SELECT version FROM email_messages WHERE message_id = '${messageId}'`,
        );
      expect(rows).toEqual([{ version: 2 }]);
    });

    it('takes over a reservation that stayed in sending longer than the window, measured with the clock of the database', async () => {
      const ledger = app.get(EmailLedger);
      const entry = (messageId: string) => ({
        messageId,
        template: EmailTemplate.MfaCode,
        templateVersion: 1,
        recipientHash: 'b'.repeat(64),
      });
      const stale = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f81';
      const fresh = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f82';
      await ledger.reserve(entry(stale), SendEmailUseCase.ABANDONED_AFTER_MS);
      await ledger.reserve(entry(fresh), SendEmailUseCase.ABANDONED_AFTER_MS);
      await app.servers
        .catalog()
        .query(
          `UPDATE email_messages SET updated_at = now() - interval '3 minutes' WHERE message_id = '${stale}'`,
        );

      const retaken = await ledger.reserve(
        entry(stale),
        SendEmailUseCase.ABANDONED_AFTER_MS,
      );
      const inFlight = await ledger.reserve(
        entry(fresh),
        SendEmailUseCase.ABANDONED_AFTER_MS,
      );

      expect(retaken).toEqual({ kind: EmailReservationKind.Reserved });
      expect(inFlight).toMatchObject({
        kind: EmailReservationKind.Taken,
        current: { status: EmailStatus.Sending },
      });
    });

    it('saves the same new delivery twice at once without a duplicate key and counts both writes', async () => {
      const ref = { userId: ANA.userId, homeTenantId: ANA.tenantId };
      const id = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f72';
      const save = (status: DeliveryStatus, attempts: number) =>
        app
          .get(DeliveryRepository)
          .forUser(ref)
          .save({
            id,
            notificationId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f73',
            userId: ref.userId,
            homeTenantId: ref.homeTenantId,
            channel: NotificationChannel.Email,
            status,
            attempts,
            nextAttemptAt: new Date('2026-11-20T10:00:00.000Z'),
            title: 'Factura',
            body: 'Tu factura está lista',
            locale: 'es',
          });

      await Promise.all([
        save(DeliveryStatus.Pending, 0),
        save(DeliveryStatus.Failed, 1),
      ]);

      await expect(
        rowsIn(
          0,
          `SELECT version FROM notification_deliveries WHERE id = '${id}'`,
        ),
      ).resolves.toEqual([{ version: 2 }]);
    });

    it('withdraws a notification from the inbox and stops its email from being retried', async () => {
      const erin = {
        userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b09',
        tenantId: NotificationsTestApp.TENANT_A,
        email: 'erin@example.com',
      };
      await app.clientOf(erin);
      await app.mailpit.rejectRecipients();
      const notificationId = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f90';
      try {
        await app.internal().invoke(NotifyUserCall, {
          notificationId,
          user: { userId: erin.userId, homeTenantId: erin.tenantId },
          tenantId: erin.tenantId,
          type: NotificationType.InvoiceIssued,
          parameters: [{ name: TemplateParameter.Reference, value: 'F-0900' }],
        });
      } finally {
        await app.mailpit.acceptRecipients();
      }

      const withdrawn = await app.internal().invoke(WithdrawNotificationCall, {
        notificationId,
        user: { userId: erin.userId, homeTenantId: erin.tenantId },
      });

      expect(withdrawn).toEqual({
        kind: CallOutcomeKind.Success,
        value: { notificationId, withdrawn: true },
      });
      await expect(
        rowsIn(0, `SELECT 1 FROM notifications WHERE id = '${notificationId}'`),
      ).resolves.toEqual([]);
      await expect(
        rowsIn(
          0,
          `SELECT status FROM notification_deliveries WHERE notification_id = '${notificationId}' AND channel = 'email'`,
        ),
      ).resolves.toEqual([{ status: DeliveryStatus.Withdrawn }]);
    });

    it('stores a push the none sender skipped and reads it back as skipped', async () => {
      const ref = { userId: ANA.userId, homeTenantId: ANA.tenantId };
      const notificationId = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f75';
      const skipped = {
        id: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f74',
        notificationId,
        userId: ref.userId,
        homeTenantId: ref.homeTenantId,
        channel: NotificationChannel.Push,
        status: DeliveryStatus.Skipped,
        attempts: 1,
        nextAttemptAt: new Date('2026-11-20T10:00:00.000Z'),
        title: 'Invoice',
        body: 'Your invoice is ready',
        locale: 'en',
      };

      const deliveries = app.get(DeliveryRepository).forUser(ref);
      await deliveries.save(skipped);
      const stored = await deliveries.ofNotification(notificationId);

      expect(stored).toEqual([
        expect.objectContaining({
          channel: NotificationChannel.Push,
          status: DeliveryStatus.Skipped,
        }),
      ]);
    });

    it('places a tenant onboarded by identity in the shard of its group once and takes it out when the onboarding is undone', async () => {
      const rehearsal = new TenantDirectoryRehearsal(
        NotificationsTenantDirectoryCalls,
        app.internal(),
        app.servers,
      );

      const report = await rehearsal.rehearse();

      expect(report.placements).toEqual([
        { kind: CallOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: CallOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.placedRows).toEqual([
        {
          region: ProvisionedService.REGION,
          shard_group: [rehearsal.expectedShard()],
          status: TenantStatus.Active,
        },
      ]);
      expect(report.removals).toEqual([
        { kind: CallOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: CallOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.rowsAfterRemoval).toEqual([]);
      expect(report.unknownGroup).toMatchObject({
        kind: CallOutcomeKind.ProtocolViolation,
        code: TenantMoveErrorCode.UnknownTarget,
      });
    });
  },
);
