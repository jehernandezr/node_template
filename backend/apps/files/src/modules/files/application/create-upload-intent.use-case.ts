import { Injectable } from '@nestjs/common';
import { FilesLimits, type UploadIntent } from '@contracts/files';
import { UsageMetric } from '@contracts/billing';
import { FileStorage } from '@platform/files';
import {
  Clock,
  DurationMs,
  IdGenerator,
  TransactionManager,
} from '@platform/kernel';
import { QuotaChecker, QuotaExceededError } from '@platform/quotas';
import { FilesDefaults } from '../../../shared/constants/files-defaults.constants.ts';
import { UploadParts } from '../../../shared/utils/upload-parts.ts';
import { FileRecord } from '../domain/file-record.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import { FileViews } from './file-views.ts';
import type { UserRef } from '@contracts/platform';

/** An upload the client declares before sending the bytes. */
export interface CreateUploadIntentInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  /** Base64 SHA-256 the upload must match. */
  readonly sha256?: string;
  /** Days to keep the file before its retention deletes it. */
  readonly retentionDays?: number;
}

/**
 * Registers a file pending its upload and signs the link the client uploads the bytes to. A file above
 * `FilesLimits.singleUploadMaxBytes` goes up in parts: the storage opens a multipart upload, kept on the record, and
 * every part gets its own link.
 */
@Injectable()
export class CreateUploadIntentUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly quotas: QuotaChecker,
  ) {}

  /**
   * Stores the record, then signs an upload link bound to its key, type and size, or one link per part. With a
   * `storage_gb` limit in the tenant's plan, the ready files and the pending intents plus this one must fit in it.
   * @param input Tenant, author and what the client will upload.
   * @returns The pending file and its upload link or part links.
   * @throws QuotaExceededError when the file does not fit in the plan's storage.
   */
  async execute(input: CreateUploadIntentInput): Promise<UploadIntent> {
    await this.enforceStorage(input.tenantId, input.size);
    const id = this.ids.next().toString();
    const key = FileRecord.storageKeyOf(input.tenantId, id);
    const multipartUploadId = UploadParts.isMultipart(input.size)
      ? await this.storage.startMultipartUpload(key, input.contentType)
      : undefined;
    const record = await this.transactions.runInTransaction(() =>
      this.files.insert(
        FileRecord.create({
          id,
          fileName: input.fileName,
          contentType: input.contentType,
          size: input.size,
          ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
          ...(multipartUploadId === undefined ? {} : { multipartUploadId }),
          ...(input.retentionDays === undefined
            ? {}
            : { retentionDays: input.retentionDays }),
          createdBy: input.actor,
          now: this.clock.now(),
        }),
      ),
    );
    const expiresInMs = FilesLimits.uploadLinkSeconds * DurationMs.Second;
    if (multipartUploadId !== undefined) {
      const parts = await Promise.all(
        Array.from({ length: UploadParts.count(input.size) }, (_, index) =>
          this.storage.createPartUploadUrl(key, {
            uploadId: multipartUploadId,
            partNumber: index + 1,
            size: UploadParts.sizeOf(input.size, index + 1),
            expiresInMs,
          }),
        ),
      );
      return { file: FileViews.of(record), parts: parts.map(FileViews.link) };
    }
    const upload = await this.storage.createUploadUrl(key, {
      contentType: input.contentType,
      size: input.size,
      expiresInMs,
      ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
    });
    return { file: FileViews.of(record), upload: FileViews.link(upload) };
  }

  private async enforceStorage(tenantId: string, size: number): Promise<void> {
    const quota = await this.quotas.check(tenantId, UsageMetric.StorageGb, 0);
    if (quota.limit === 0) {
      return;
    }
    const used = await this.files.storedBytes();
    if (used + size > quota.limit * FilesDefaults.bytesPerStorageGb) {
      throw new QuotaExceededError(
        UsageMetric.StorageGb,
        quota.limit,
        Math.ceil(used / FilesDefaults.bytesPerStorageGb),
      );
    }
  }
}
