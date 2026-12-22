import { Injectable } from '@nestjs/common';
import {
  FileReadyEvent,
  FileRejection,
  FileStatus,
  type StoredFileView,
} from '@contracts/files';
import {
  FileStorage,
  MalwareScanner,
  MalwareVerdict,
  type StoredFileHead,
} from '@platform/files';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { UploadParts } from '../../../shared/utils/upload-parts.ts';
import type { FileRecord } from '../domain/file-record.ts';
import { FilesError } from '../domain/files.error.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import type { FileCommandInput } from './file-command.input.ts';
import { FileViews } from './file-views.ts';

/**
 * Checks what the client uploaded against what it declared, after joining the
 * parts of a multipart upload, then asks the malware scanner. A match the scan
 * finds clean makes the file `Ready` and publishes `FileReady`; a match whose scan
 * is still running leaves it `Scanning` until `settleScan` sees the verdict; a
 * mismatch, or a scan that finds a threat or cannot check the bytes, rejects it
 * and deletes the bytes. Repeating it returns the file as it stands.
 */
@Injectable()
export class CompleteUploadUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
    private readonly scanner: MalwareScanner,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Accepts, leaves scanning or rejects the upload of a file.
   * @param input Tenant, actor and file.
   * @returns The ready or scanning file.
   * @throws FilesError `FILE.NOT_FOUND`, `UPLOAD.MISSING` when nothing was uploaded or a part is missing,
   *   `UPLOAD.MISMATCH` when the bytes are not the declared ones, or `UPLOAD.MALWARE` when the scan rejected them.
   */
  async execute(input: FileCommandInput): Promise<StoredFileView> {
    const found = await this.files.find(input.fileId);
    if (found === null) {
      throw FilesError.notFound();
    }
    if (found.status !== FileStatus.PendingUpload) {
      return CompleteUploadUseCase.viewOrReject(found);
    }
    const completed = await this.completePending(input.tenantId, found);
    if (completed === null) {
      throw FilesError.uploadMissing();
    }
    return CompleteUploadUseCase.viewOrReject(completed);
  }

  /**
   * Completes the upload of a file once the storage reports its object, as the storage event does: the same checks
   * as `execute`, without failing when the file is gone, already completed or rejected.
   * @param tenantId Tenant in the request context.
   * @param fileId File whose object was created.
   * @returns The status of the file, or `null` when it no longer exists.
   */
  async completeStored(
    tenantId: string,
    fileId: string,
  ): Promise<FileStatus | null> {
    const found = await this.files.find(fileId);
    if (found === null) {
      return null;
    }
    if (found.status !== FileStatus.PendingUpload) {
      return found.status;
    }
    const completed = await this.completePending(tenantId, found);
    return (completed ?? found).status;
  }

  /**
   * Settles a scanning file once its scan has a verdict, as the `files.resolve-malware-scans` job does.
   * @param tenantId Tenant in the request context.
   * @param fileId File waiting for its scan.
   * @returns The status of the file, or `null` when it no longer exists.
   */
  async settleScan(
    tenantId: string,
    fileId: string,
  ): Promise<FileStatus | null> {
    const found = await this.files.find(fileId);
    if (found === null) {
      return null;
    }
    if (found.status !== FileStatus.Scanning) {
      return found.status;
    }
    const saved = await this.scanAndSave(
      tenantId,
      found.storageKey(tenantId),
      found,
      false,
    );
    return saved.status;
  }

  private async completePending(
    tenantId: string,
    record: FileRecord,
  ): Promise<FileRecord | null> {
    const key = record.storageKey(tenantId);
    const uploaded = await this.uploaded(
      key,
      record.multipartUploadId,
      record.size,
    );
    if (uploaded === null) {
      return null;
    }
    record.complete(uploaded);
    return this.scanAndSave(tenantId, key, record, true);
  }

  private async scanAndSave(
    tenantId: string,
    key: string,
    record: FileRecord,
    changed: boolean,
  ): Promise<FileRecord> {
    let settled = changed;
    if (record.status === FileStatus.Scanning) {
      const verdict = await this.scanner.verdict(key);
      if (verdict !== MalwareVerdict.Pending) {
        settled =
          record.settleScan(
            verdict === MalwareVerdict.Clean,
            this.clock.now(),
          ) || settled;
      }
    }
    if (!settled) {
      return record;
    }
    const saved = await this.transactions.runInTransaction(async () => {
      const updated = await this.files.update(record);
      const state = updated.snapshot();
      if (state.status === FileStatus.Ready) {
        await this.bus.publish(
          FileReadyEvent,
          {
            tenantId,
            fileId: state.id,
            contentType: state.contentType,
            size: state.size,
            createdBy: state.createdBy,
            readyAt: (state.readyAt ?? this.clock.now()).toISOString(),
          },
          { tenantId, groupId: state.id },
        );
      }
      return updated;
    });
    if (saved.status === FileStatus.Rejected) {
      await this.storage.delete(key);
    }
    return saved;
  }

  /**
   * What the storage holds under the key. A multipart upload is joined first, unless a completion that failed after
   * joining it already did; while a part is missing there is nothing yet.
   */
  private async uploaded(
    key: string,
    multipartUploadId: string | null,
    size: number,
  ): Promise<StoredFileHead | null> {
    const head = await this.storage.head(key);
    if (head !== null || multipartUploadId === null) {
      return head;
    }
    const joined = await this.storage.completeMultipartUpload(
      key,
      multipartUploadId,
      UploadParts.count(size),
    );
    return joined ? this.storage.head(key) : null;
  }

  private static viewOrReject(record: FileRecord): StoredFileView {
    if (record.status !== FileStatus.Rejected) {
      return FileViews.of(record);
    }
    throw record.rejection === FileRejection.Malware
      ? FilesError.uploadMalware()
      : FilesError.uploadMismatch();
  }
}
