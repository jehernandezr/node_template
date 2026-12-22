import { Injectable } from '@nestjs/common';
import { Clock, type JobContext } from '@platform/kernel';
import { TenantFanOut } from '@platform/persistence';
import { FileMaintenance } from '../ports/file-maintenance.ts';
import { DeleteFileUseCase } from './delete-file.use-case.ts';

/**
 * Deletes the files whose retention ended, each in its tenant as a deletion by hand: the record and `FileDeleted`
 * together, then the bytes. A run takes a batch; what is left goes on the next run, and a failed file is retried.
 */
@Injectable()
export class DeleteRetainedFilesUseCase {
  private static readonly BATCH = 500;

  constructor(
    private readonly maintenance: FileMaintenance,
    private readonly deletion: DeleteFileUseCase,
    private readonly fanOut: TenantFanOut,
    private readonly clock: Clock,
  ) {}

  /**
   * Deletes a batch of files past their retention.
   * @param job Run context, with its abort signal, when a job runs it.
   * @returns How many files were deleted.
   */
  async execute(job?: JobContext): Promise<number> {
    const due = await this.maintenance.retainedUntil(
      this.clock.now(),
      DeleteRetainedFilesUseCase.BATCH,
    );
    const failed = await this.fanOut.each(
      due,
      (file) => file.tenantId,
      (file) => this.deletion.remove(file.tenantId, file.fileId),
      job,
      {
        message: 'the deletion of a retained file failed; retried later',
        detailsOf: (file) => ({ fileId: file.fileId }),
      },
    );
    return due.length - failed;
  }
}
