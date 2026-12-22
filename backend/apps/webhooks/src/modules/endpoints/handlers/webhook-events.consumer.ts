import { Injectable } from '@nestjs/common';
import {
  FileDeletedEvent,
  FileReadyEvent,
  type FileDeletedPayload,
  type FileReadyPayload,
} from '@contracts/files';
import {
  TaskCreatedEvent,
  TaskDeletedEvent,
  TaskUpdatedEvent,
  type TaskCreatedPayload,
  type TaskDeletedPayload,
  type TaskUpdatedPayload,
} from '@contracts/tasks';
import type { MessageEnvelope } from '@platform/messaging';
import { Subscribe } from '@platform/messaging/nest';
import { RecordDeliveriesUseCase } from '../application/record-deliveries.use-case.ts';

/** Queue `webhooks-events`: the tasks and files events that tenants receive on their endpoints. */
@Injectable()
export class WebhookEventsConsumer {
  constructor(private readonly record: RecordDeliveriesUseCase) {}

  /**
   * Records the deliveries of a created task.
   * @param _data Event payload, also in the envelope.
   * @param envelope Event envelope; its id makes the deliveries idempotent.
   */
  @Subscribe(TaskCreatedEvent)
  onTaskCreated(
    _data: TaskCreatedPayload,
    envelope: MessageEnvelope<TaskCreatedPayload>,
  ): Promise<void> {
    return this.recordOf(envelope);
  }

  /**
   * Records the deliveries of a changed task.
   * @param _data Event payload, also in the envelope.
   * @param envelope Event envelope; its id makes the deliveries idempotent.
   */
  @Subscribe(TaskUpdatedEvent)
  onTaskUpdated(
    _data: TaskUpdatedPayload,
    envelope: MessageEnvelope<TaskUpdatedPayload>,
  ): Promise<void> {
    return this.recordOf(envelope);
  }

  /**
   * Records the deliveries of a deleted task.
   * @param _data Event payload, also in the envelope.
   * @param envelope Event envelope; its id makes the deliveries idempotent.
   */
  @Subscribe(TaskDeletedEvent)
  onTaskDeleted(
    _data: TaskDeletedPayload,
    envelope: MessageEnvelope<TaskDeletedPayload>,
  ): Promise<void> {
    return this.recordOf(envelope);
  }

  /**
   * Records the deliveries of a file that became ready.
   * @param _data Event payload, also in the envelope.
   * @param envelope Event envelope; its id makes the deliveries idempotent.
   */
  @Subscribe(FileReadyEvent)
  onFileReady(
    _data: FileReadyPayload,
    envelope: MessageEnvelope<FileReadyPayload>,
  ): Promise<void> {
    return this.recordOf(envelope);
  }

  /**
   * Records the deliveries of a deleted file.
   * @param _data Event payload, also in the envelope.
   * @param envelope Event envelope; its id makes the deliveries idempotent.
   */
  @Subscribe(FileDeletedEvent)
  onFileDeleted(
    _data: FileDeletedPayload,
    envelope: MessageEnvelope<FileDeletedPayload>,
  ): Promise<void> {
    return this.recordOf(envelope);
  }

  private async recordOf(envelope: MessageEnvelope): Promise<void> {
    const tenantId = envelope.tenantid ?? null;
    if (tenantId === null) {
      return;
    }
    await this.record.execute({
      messageId: envelope.id,
      tenantId,
      type: envelope.type,
      time: envelope.time,
      data: envelope.data,
    });
  }
}
