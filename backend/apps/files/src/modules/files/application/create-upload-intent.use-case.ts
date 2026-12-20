import { Injectable } from '@nestjs/common';
import { FilesLimits, type UploadIntent } from '@contracts/files';
import { FileStorage } from '@platform/files';
import {
  Clock,
  DurationMs,
  IdGenerator,
  TransactionManager,
} from '@platform/kernel';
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
  ) {}

  /**
   * Stores the record, then signs an upload link bound to its key, type and size.
   * @param input Tenant, author and what the client will upload.
   * @returns The pending file and its upload link.
   */
  async execute(input: CreateUploadIntentInput): Promise<UploadIntent> {
    const record = await this.transactions.runInTransaction(() =>
      this.files.insert(
        FileRecord.create({
          id: this.ids.next().toString(),
          fileName: input.fileName,
          contentType: input.contentType,
          size: input.size,
          ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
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
}
