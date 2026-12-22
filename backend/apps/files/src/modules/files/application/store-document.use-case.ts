import { Injectable } from '@nestjs/common';
import {
  FileReadyEvent,
  type StoreDocumentInput,
  type StoredFileView,
} from '@contracts/files';
import { FileKeys, FileStorage } from '@platform/files';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { FileRecord } from '../domain/file-record.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import { FileViews } from './file-views.ts';

/**
 * Stores a document another service generated: the bytes go up under a compliance lock first, then the ready record
 * and `FileReady` in one transaction. A failure between both leaves locked bytes no record points to until their lock
 * ends; the caller retries with the same idempotency key. The document skips the storage quota, because a legal record
 * cannot wait for room.
 */
@Injectable()
export class StoreDocumentUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Stores the document in the tenant of the request context.
   * @param input Tenant, author, name, type, base64 bytes and days of lock.
   * @returns The ready, locked file.
   */
  async execute(input: StoreDocumentInput): Promise<StoredFileView> {
    const bytes = Buffer.from(input.contentBase64, 'base64');
    const sha256 = FileKeys.sha256Of(bytes);
    const record = FileRecord.lockedDocument({
      id: this.ids.next().toString(),
      fileName: input.fileName,
      contentType: input.contentType,
      size: bytes.length,
      sha256,
      lockDays: input.lockDays,
      createdBy: input.createdBy,
      now: this.clock.now(),
    });
    const state = record.snapshot();
    await this.storage.putLocked(
      record.storageKey(input.tenantId),
      bytes,
      state.contentType,
      sha256,
      state.deleteAfter ?? state.createdAt,
    );
    const saved = await this.transactions.runInTransaction(async () => {
      const inserted = await this.files.insert(record);
      await this.bus.publish(
        FileReadyEvent,
        {
          tenantId: input.tenantId,
          fileId: state.id,
          contentType: state.contentType,
          size: state.size,
          createdBy: state.createdBy,
          readyAt: state.createdAt.toISOString(),
        },
        { tenantId: input.tenantId, groupId: state.id },
      );
      return inserted;
    });
    return FileViews.of(saved);
  }
}
