import { Injectable } from '@nestjs/common';
import type { StoredFileView } from '@contracts/files';
import { FilesError } from '../domain/files.error.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import { FileViews } from './file-views.ts';

/** Reads a file's metadata. */
@Injectable()
export class GetFileUseCase {
  constructor(private readonly files: FileRecordRepository) {}

  /**
   * Returns a file of the active tenant.
   * @param fileId Id of the file.
   * @returns Its view.
   * @throws FilesError `FILE.NOT_FOUND`.
   */
  async execute(fileId: string): Promise<StoredFileView> {
    const record = await this.files.find(fileId);
    if (record === null) {
      throw FilesError.notFound();
    }
    return FileViews.of(record);
  }
}
