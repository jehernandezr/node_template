import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';
import { ReportsDefaults } from '../../../../shared/constants/reports-defaults.constants.js';
import { ReportsSettings } from '../../../../reports.settings.js';
import { ReportRunMaintenance } from '../../domain/ports/report-run-maintenance.js';

/**
 * Erases for good the requesters whose grace period ended: replaces them with the erased requester in every run of
 * every shard and then takes their mark away. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedRequestersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasures,
    private readonly maintenance: ReportRunMaintenance,
    private readonly clock: Clock,
    settings: ReportsSettings,
  ) {
    this.graceMs = settings.values.REPORTS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Replaces each requester marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  async execute(): Promise<number> {
    const due = await this.erasures.dueBefore(
      new Date(this.clock.now().getTime() - this.graceMs),
    );
    for (const user of due) {
      await this.maintenance.replaceRequester(
        user.userId,
        ReportsDefaults.erasedRequester,
      );
      await this.erasures.unmark(user.userId);
    }
    return due.length;
  }
}
