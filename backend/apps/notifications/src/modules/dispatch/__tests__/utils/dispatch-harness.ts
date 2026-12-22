import { InMemoryUserErasures } from '@platform/persistence/test-utils';
import { NotificationType, TemplateParameter } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { ChannelDeliverer } from '../../application/channel-deliverer.ts';
import type { NotifyInput } from '../../application/notify.input.ts';
import { EraseUserDeliveriesUseCase } from '../../application/erase-user-deliveries.use-case.ts';
import { LocalDispatchFacade } from '../../application/local-dispatch.facade.ts';
import { NotifyUserUseCase } from '../../application/notify-user.use-case.ts';
import { RetryDeliveriesJob } from '../../handlers/retry-deliveries.job.ts';
import { RetryDeliveriesUseCase } from '../../application/retry-deliveries.use-case.ts';
import { RecordPushReceiptUseCase } from '../../application/record-push-receipt.use-case.ts';
import { WakeDeviceUseCase } from '../../application/wake-device.use-case.ts';
import { WithdrawNotificationUseCase } from '../../application/withdraw-notification.use-case.ts';
import { DeliveryStatus } from '../../domain/delivery.ts';
import { FailedDeliveries } from '../../ports/failed-deliveries.ts';
import type { Delivery } from '../../domain/delivery.ts';
import {
  FixedPreferences,
  InMemoryDeliveries,
  InMemoryInbox,
  RecordingEmail,
  RecordingPush,
  RecordingRealtime,
  StaticRecipients,
} from './dispatch-fakes.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/** The pending or failed in-memory deliveries whose next attempt is due, as the job would see them. */
class InMemoryFailedDeliveries extends FailedDeliveries {
  constructor(private readonly deliveries: InMemoryDeliveries) {
    super();
  }

  override async due(now: Date, limit: number): Promise<readonly Delivery[]> {
    return this.deliveries
      .all()
      .filter(
        (d) =>
          (d.status === DeliveryStatus.Pending ||
            d.status === DeliveryStatus.Failed) &&
          d.nextAttemptAt <= now,
      )
      .sort((a, b) => a.nextAttemptAt.getTime() - b.nextAttemptAt.getTime())
      .slice(0, limit);
  }
}

/** `NotifyUserUseCase` and its retry job over fakes, with deterministic clock and ids. */
export class DispatchHarness {
  static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = DispatchHarness.ids.next().toString();
  static readonly ANA: UserRef = {
    userId: DispatchHarness.ids.next().toString(),
    homeTenantId: DispatchHarness.TENANT,
  };
  static readonly NOTIFICATION_ID = DispatchHarness.ids.next().toString();

  readonly clock = new FixedClock();
  readonly preferences = new FixedPreferences();
  readonly inbox = new InMemoryInbox();
  readonly realtime = new RecordingRealtime();
  readonly deliveries = new InMemoryDeliveries();
  readonly recipients = new StaticRecipients().add({
    ref: DispatchHarness.ANA,
    email: 'ana@example.com',
    locale: 'es',
    displayName: 'Ana',
  });
  readonly email = new RecordingEmail();
  readonly push = new RecordingPush();
  readonly logger = new RecordingLogger();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  private readonly deliverer = new ChannelDeliverer(
    this.email,
    this.push,
    this.clock,
  );
  readonly erasures = new InMemoryUserErasures();
  readonly notifyUser = new NotifyUserUseCase(
    this.recipients,
    this.preferences,
    this.inbox,
    this.realtime,
    this.deliveries,
    this.deliverer,
    this.bus,
    this.transactions,
    this.clock,
    this.erasures,
  );
  readonly withdraw = new WithdrawNotificationUseCase(
    this.inbox,
    this.deliveries,
    this.realtime,
    this.transactions,
  );
  readonly facade = new LocalDispatchFacade(
    this.notifyUser,
    new EraseUserDeliveriesUseCase(this.deliveries),
  );
  readonly retry = new RetryDeliveriesJob(
    new RetryDeliveriesUseCase(
      new InMemoryFailedDeliveries(this.deliveries),
      this.recipients,
      this.deliverer,
      this.deliveries,
      this.clock,
      this.logger,
    ),
  );

  readonly receipts = new RecordPushReceiptUseCase(this.deliveries, this.clock);
  readonly wakeDevice = new WakeDeviceUseCase(
    this.recipients,
    this.push,
    DispatchHarness.ids,
  );

  input(overrides: Partial<NotifyInput> = {}): NotifyInput {
    return {
      notificationId: DispatchHarness.NOTIFICATION_ID,
      user: DispatchHarness.ANA,
      tenantId: DispatchHarness.TENANT,
      type: NotificationType.InvoiceIssued,
      parameters: new Map([[TemplateParameter.Reference, 'F-0042']]),
      ...overrides,
    };
  }
}
