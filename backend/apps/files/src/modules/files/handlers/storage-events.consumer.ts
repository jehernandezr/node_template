import { Injectable } from '@nestjs/common';
import {
  StorageObjectCreatedCommand,
  type StorageObjectCreatedPayload,
} from '@contracts/files';
import { Subscribe } from '@platform/messaging/nest';
import { CompleteStoredObjectUseCase } from '../application/complete-stored-object.use-case.ts';

/** Queue `files-storage`: the objects the files bucket reports as created. */
@Injectable()
export class StorageEventsConsumer {
  constructor(private readonly completion: CompleteStoredObjectUseCase) {}

  /**
   * Completes the upload of the object the storage created.
   * @param data Key and size of the object.
   */
  @Subscribe(StorageObjectCreatedCommand)
  async onObjectCreated(data: StorageObjectCreatedPayload): Promise<void> {
    await this.completion.execute(data);
  }
}
