import { Injectable } from '@nestjs/common';
import { FileDeletedEvent } from '@contracts/files';
import { FileStorage } from '@platform/files';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { FilesError } from '../domain/files.error.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import type { FileCommandInput } from './file-command.input.ts';

/**
 * Deletes a file: the record and `FileDeleted` in one transaction, then the
 * bytes. A failure after the commit leaves bytes no record points to.
 */
@Injectable()
export class DeleteFileUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Deletes a file of the active tenant.
   * @param input Tenant, actor and file.
   * @throws FilesError `FILE.NOT_FOUND`.
   */
  execute(input: FileCommandInput): Promise<void> {
    return this.remove(input.tenantId, input.fileId);
  }

  /**
   * Deletes a file of the active tenant without an actor, as its retention does.
   * @param tenantId Tenant in the request context.
   * @param fileId File to delete.
   * @throws FilesError `FILE.NOT_FOUND`.
   */
  async remove(tenantId: string, fileId: string): Promise<void> {
    const key = await this.transactions.runInTransaction(async () => {
      const record = await this.files.find(fileId);
      if (record === null) {
        throw FilesError.notFound();
      }
      await this.files.remove(record);
      await this.bus.publish(
        FileDeletedEvent,
        {
          tenantId: tenantId,
          fileId: record.id,
          deletedAt: this.clock.now().toISOString(),
        },
        { tenantId: tenantId, groupId: record.id },
      );
      return record.storageKey(tenantId);
    });
    await this.storage.delete(key);
  }
}
