import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { UserErasureCycle } from '@platform/persistence';
import { FilesDefaults } from '../../../shared/constants/files-defaults.constants.ts';
import { FilesSettings } from '../../../files.settings.ts';
import { FileMaintenance } from '../ports/file-maintenance.ts';

/**
 * Anonymizes the uploaders erased more than `FILES_ERASURE_GRACE_DAYS` ago and takes their mark away. The files belong
 * to their tenant and stay; only the person leaves them.
 */
@Injectable()
export class PurgeErasedUploadersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly maintenance: FileMaintenance,
    settings: FilesSettings,
  ) {
    this.graceMs = settings.values.FILES_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Purges the uploaders whose grace period ended.
   * @returns How many users were purged.
   */
  execute(): Promise<number> {
    return this.erasures.purge(this.graceMs, (user) =>
      this.maintenance.replaceUploader(
        user.userId,
        FilesDefaults.erasedUploader,
      ),
    );
  }
}
