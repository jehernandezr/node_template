import {
  ChangeMessageVisibilityBatchCommand,
  type SQSClient,
} from '@aws-sdk/client-sqs';
import type { Clock } from '@platform/kernel';
import type { QueueDef } from '@platform/messaging';
import type { LoggerPort } from '@platform/observability';
import { Deadline } from '@platform/primitives';
import type { AwsErrorTranslator } from './aws-error-translator.js';
import type { AwsMessagingNames } from './aws-messaging-names.js';
import { AwsOperation } from './aws-operation.enum.js';
import { SqsConsumerConfig } from './sqs-consumer-config.js';
import type { SqsDelivery } from './sqs-delivery.js';
import { SqsVisibilityLease } from './sqs-visibility-lease.js';

/**
 * Keeps the deliveries of a batch invisible while the batch is processed: every half of the queue's visibility
 * timeout it extends the unsettled ones to a whole timeout, so a slow message does not let the rest of the batch
 * reappear and be received again before its turn. A failed extension is logged and retried on the next beat.
 */
export class SqsVisibilityExtender {
  private static readonly MS_PER_SECOND = 1_000;
  private static readonly BEATS_PER_TIMEOUT = 2;

  constructor(
    private readonly sqs: SQSClient,
    private readonly names: AwsMessagingNames,
    private readonly queue: QueueDef,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
    private readonly errors: AwsErrorTranslator,
  ) {}

  /**
   * Runs the processing of a batch with its deliveries kept invisible until each one is settled.
   * @param deliveries Deliveries of the batch.
   * @param work Processes the batch and settles each delivery on the lease once its outcome is known.
   * @returns What `work` returns, once the extensions have stopped.
   */
  async extendWhile<T>(
    deliveries: readonly SqsDelivery[],
    work: (lease: SqsVisibilityLease) => Promise<T>,
  ): Promise<T> {
    const lease = new SqsVisibilityLease(deliveries);
    const stop = new AbortController();
    const beating = this.beat(lease, stop.signal);
    try {
      return await work(lease);
    } finally {
      stop.abort();
      await beating;
    }
  }

  private async beat(
    lease: SqsVisibilityLease,
    signal: AbortSignal,
  ): Promise<void> {
    const intervalMs =
      (this.queue.visibilityTimeoutSeconds *
        SqsVisibilityExtender.MS_PER_SECOND) /
      SqsVisibilityExtender.BEATS_PER_TIMEOUT;
    while (!signal.aborted) {
      try {
        await Deadline.after(intervalMs * 2, this.clock).sleep(
          intervalMs,
          signal,
        );
      } catch {
        return;
      }
      const pending = lease.pending();
      if (pending.length > 0) {
        await lease.track(this.extend(pending));
      }
    }
  }

  private async extend(deliveries: readonly SqsDelivery[]): Promise<void> {
    try {
      const queueUrl = await this.names.queueUrl(
        this.names.queueName(this.queue.name, this.queue.isFifo),
      );
      for (
        let start = 0;
        start < deliveries.length;
        start += SqsConsumerConfig.MAX_BATCH_SIZE
      ) {
        const chunk = deliveries.slice(
          start,
          start + SqsConsumerConfig.MAX_BATCH_SIZE,
        );
        const output = await this.sqs.send(
          new ChangeMessageVisibilityBatchCommand({
            QueueUrl: queueUrl,
            Entries: chunk.map((delivery, index) => ({
              Id: String(index),
              ReceiptHandle: delivery.receiptHandle,
              VisibilityTimeout: this.queue.visibilityTimeoutSeconds,
            })),
          }),
        );
        for (const failed of output.Failed ?? []) {
          this.logger.warn('could not extend message visibility', {
            message_id: chunk[Number(failed.Id)]?.messageId,
            error_code: failed.Code,
            error_message: failed.Message,
          });
        }
      }
    } catch (err) {
      const error = this.errors.translate(
        AwsOperation.ChangeMessageVisibilityBatch,
        err,
        this.queue.name,
      );
      this.logger.warn('could not extend message visibility', {
        error_code: error.code,
        error,
      });
    }
  }
}
