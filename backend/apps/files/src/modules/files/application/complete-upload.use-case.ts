import { Injectable } from '@nestjs/common';
import {
  FileReadyEvent,
  FileStatus,
  type StoredFileView,
} from '@contracts/files';
import { FileStorage } from '@platform/files';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { FilesError } from '../domain/files.error.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import type { FileCommandInput } from './file-command.input.ts';
import { FileViews } from './file-views.ts';

/**
 * Checks what the client uploaded against what it declared. A match makes the
 * file `Ready` and publishes `FileReady`; a mismatch rejects it and deletes the
 * bytes. Repeating it on a ready file returns the file.
 */
@Injectable()
export class CompleteUploadUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Accepts or rejects the upload of a file.
   * @param input Tenant, actor and file.
   * @returns The ready file.
   * @throws FilesError `FILE.NOT_FOUND`, `UPLOAD.MISSING` when nothing was uploaded, or `UPLOAD.MISMATCH` when the file is rejected.
   */
  async execute(input: FileCommandInput): Promise<StoredFileView> {
    const found = await this.files.find(input.fileId);
    if (found === null) {
      throw FilesError.notFound();
    }
    const key = found.storageKey(input.tenantId);
    if (found.status === FileStatus.PendingUpload) {
      const uploaded = await this.storage.head(key);
      if (uploaded === null) {
        throw FilesError.uploadMissing();
      }
      const saved = await this.transactions.runInTransaction(async () => {
        found.complete(uploaded, this.clock.now());
        const record = await this.files.update(found);
        const state = record.snapshot();
        if (state.status === FileStatus.Ready) {
          await this.bus.publish(
            FileReadyEvent,
            {
              tenantId: input.tenantId,
              fileId: state.id,
              contentType: state.contentType,
              size: state.size,
              createdBy: state.createdBy,
              readyAt: (state.readyAt ?? this.clock.now()).toISOString(),
            },
            { tenantId: input.tenantId, groupId: state.id },
          );
        }
        return record;
      });
      if (saved.status === FileStatus.Rejected) {
        await this.storage.delete(key);
      }
      return CompleteUploadUseCase.viewOrReject(
        saved.status,
        FileViews.of(saved),
      );
    }
    return CompleteUploadUseCase.viewOrReject(
      found.status,
      FileViews.of(found),
    );
  }

  private static viewOrReject(
    status: FileStatus,
    view: StoredFileView,
  ): StoredFileView {
    if (status === FileStatus.Rejected) {
      throw FilesError.uploadMismatch();
    }
    return view;
  }
}
