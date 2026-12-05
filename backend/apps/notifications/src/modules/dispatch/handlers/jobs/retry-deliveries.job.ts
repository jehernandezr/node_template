import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  Clock,
  ErrorDescriptor,
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { NotificationsJob } from '../../../../shared/enums/notifications-job.enum.js';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';
import { DeliveryStatus, type Delivery } from '../../domain/delivery.js';
import { FailedDeliveries } from '../../domain/ports/failed-deliveries.js';
import { RecipientDirectory } from '../../domain/ports/recipient-directory.js';
import { ChannelDeliverer } from '../../application/channel-deliverer.js';

/**
 * Retries the email and push deliveries whose next attempt is due, one batch per run. Each delivery is retried on its
 * own: one that throws is logged and reported, and the rest of the batch goes on.
 */
@Injectable()
export class RetryDeliveriesJob extends ScheduledJob {
  private static readonly EVERY_MS = 60_000;
  private static readonly BATCH = 100;
  private static readonly FAILED = 'Delivery retry failed';

  readonly name = NotificationsJob.RetryDeliveries;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: RetryDeliveriesJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(
    private readonly failed: FailedDeliveries,
    private readonly recipients: RecipientDirectory,
    private readonly deliverer: ChannelDeliverer,
    private readonly deliveries: DeliveryRepository,
    private readonly shard: ShardScopes,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  override async run(context?: JobContext): Promise<void> {
    for (const delivery of await this.failed.due(
      this.clock.now(),
      RetryDeliveriesJob.BATCH,
    )) {
      context?.signal.throwIfAborted();
      try {
        await this.retry(delivery);
      } catch (error) {
        this.logger.error(RetryDeliveriesJob.FAILED, {
          deliveryId: delivery.id,
          error: ErrorDescriptor.describe(error),
        });
        context?.itemFailed?.();
      }
    }
  }

  private async retry(delivery: Delivery): Promise<void> {
    const ref = {
      userId: delivery.userId,
      homeTenantId: delivery.homeTenantId,
    };
    const recipient = await this.recipients.find(delivery.userId);
    const result =
      recipient === undefined
        ? { ...delivery, status: DeliveryStatus.Abandoned }
        : await this.deliverer.deliver(delivery, recipient);
    await this.shard.inUserShard(ref, () => this.deliveries.save(result));
  }
}
