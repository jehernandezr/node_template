import { Injectable } from '@nestjs/common';
import { FilesLimits, FileStatus, type FileLink } from '@contracts/files';
import { FileStorage } from '@platform/files';
import { DurationMs } from '@platform/kernel';
import { FilesError } from '../domain/files.error.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import type { FileCommandInput } from './file-command.input.ts';
import { FileViews } from './file-views.ts';

/** Signs a short-lived link that downloads a ready file as an attachment with its name. */
@Injectable()
export class GetDownloadLinkUseCase {
  constructor(
    private readonly files: FileRecordRepository,
    private readonly storage: FileStorage,
  ) {}

  /**
   * Signs the download link of a file.
   * @param input Tenant, actor and file.
   * @returns The link.
   * @throws FilesError `FILE.NOT_FOUND`, or `FILE.NOT_READY` when the upload was not accepted.
   */
  async execute(input: FileCommandInput): Promise<FileLink> {
    const record = await this.files.find(input.fileId);
    if (record === null) {
      throw FilesError.notFound();
    }
    if (record.status !== FileStatus.Ready) {
      throw FilesError.notReady();
    }
    const link = await this.storage.createDownloadUrl(
      record.storageKey(input.tenantId),
      {
        expiresInMs: FilesLimits.downloadLinkSeconds * DurationMs.Second,
        downloadName: record.snapshot().fileName,
      },
    );
    return FileViews.link(link);
  }
}
