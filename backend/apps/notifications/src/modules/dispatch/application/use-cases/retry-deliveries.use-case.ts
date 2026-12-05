import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { Clock, ErrorDescriptor, type JobContext } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';
import { DeliveryStatus, type Delivery } from '../../domain/delivery.js';
import { FailedDeliveries } from '../../domain/ports/failed-deliveries.js';
import { RecipientDirectory } from '../../domain/ports/recipient-directory.js';
import { ChannelDeliverer } from '../channel-deliverer.js';

/**
 * Retries the email and push deliveries whose next attempt is due, one batch per run. Each delivery is retried on its
 * own: one that throws is logged and reported, and the rest of the batch goes on.
 */
@Injectable()
export class RetryDeliveriesUseCase {
  private static readonly BATCH = 100;
  private static readonly FAILED = 'Delivery retry failed';

  constructor(
    private readonly failed: FailedDeliveries,
    private readonly recipients: RecipientDirectory,
    private readonly deliverer: ChannelDeliverer,
    private readonly deliveries: DeliveryRepository,
    private readonly shard: ShardScopes,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Retries one batch of due deliveries.
   * @param context Run of the job: stops the batch when aborted and counts each failed delivery.
   */
  async execute(context?: JobContext): Promise<void> {
    for (const delivery of await this.failed.due(
      this.clock.now(),
      RetryDeliveriesUseCase.BATCH,
    )) {
      context?.signal.throwIfAborted();
      try {
        await this.retry(delivery);
      } catch (error) {
        this.logger.error(RetryDeliveriesUseCase.FAILED, {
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
