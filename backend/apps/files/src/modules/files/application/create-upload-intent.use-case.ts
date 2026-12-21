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
import { FileRecord } from '../domain/file-record.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import type { CreateUploadIntentInput } from './create-upload-intent.input.ts';
import { FileViews } from './file-views.ts';

/** Registers a file pending its upload and signs the link the client uploads the bytes to. */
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
   * Stores the record, then signs an upload link bound to its key, type and size. With a `storage_gb` limit in the
   * tenant's plan, the ready files and the pending intents plus this one must fit in it.
   * @param input Tenant, author and what the client will upload.
   * @returns The pending file and its upload link.
   * @throws QuotaExceededError when the file does not fit in the plan's storage.
   */
  async execute(input: CreateUploadIntentInput): Promise<UploadIntent> {
    await this.enforceStorage(input.tenantId, input.size);
    const record = await this.transactions.runInTransaction(() =>
      this.files.insert(
        FileRecord.create({
          id: this.ids.next().toString(),
          fileName: input.fileName,
          contentType: input.contentType,
          size: input.size,
          ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
          ...(input.retentionDays === undefined
            ? {}
            : { retentionDays: input.retentionDays }),
          createdBy: input.actor,
          now: this.clock.now(),
        }),
      ),
    );
    const upload = await this.storage.createUploadUrl(
      record.storageKey(input.tenantId),
      {
        contentType: input.contentType,
        size: input.size,
        expiresInMs: FilesLimits.uploadLinkSeconds * DurationMs.Second,
        ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
      },
    );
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
