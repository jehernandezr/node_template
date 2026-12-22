import { Injectable } from '@nestjs/common';
import { FilesLimits } from '@contracts/files';
import { FileStorage } from '@platform/files';
import { Clock, DurationMs } from '@platform/kernel';
import { FileMaintenance } from '../ports/file-maintenance.ts';

/**
 * Deletes the upload intents nobody completed once their link expired a day ago, then the bytes any of them got and
 * the parts of their multipart uploads. The day leaves room for a client that uploaded at the last second to
 * complete. Bytes whose deletion fails stay with no record, as after deleting a file.
 */
@Injectable()
export class ExpireAbandonedUploadsUseCase {
  private static readonly GRACE_MS = DurationMs.Day;

  constructor(
    private readonly maintenance: FileMaintenance,
    private readonly storage: FileStorage,
    private readonly clock: Clock,
  ) {}

  /**
   * Deletes the abandoned intents of every tenant.
   * @returns How many intents were deleted.
   */
  async execute(): Promise<number> {
    const cutoff = new Date(
      this.clock.now().getTime() -
        FilesLimits.uploadLinkSeconds * DurationMs.Second -
        ExpireAbandonedUploadsUseCase.GRACE_MS,
    );
    const abandoned = await this.maintenance.expireAbandoned(cutoff);
    await Promise.allSettled(
      abandoned.map(async ({ key, multipartUploadId }) => {
        if (multipartUploadId !== undefined) {
          await this.storage.abortMultipartUpload(key, multipartUploadId);
        }
        await this.storage.delete(key);
      }),
    );
    return abandoned.length;
  }
}
