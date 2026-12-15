import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { UserErasureCycle } from '@platform/persistence';
import { ReportsDefaults } from '../../../shared/constants/reports-defaults.constants.ts';
import { ReportsSettings } from '../../../reports.settings.ts';
import { ReportRunMaintenance } from '../ports/report-run-maintenance.ts';

/**
 * Erases for good the requesters whose grace period ended: replaces them with the erased requester in every run of
 * every shard and then takes their mark away. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedRequestersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly maintenance: ReportRunMaintenance,
    settings: ReportsSettings,
  ) {
    this.graceMs = settings.values.REPORTS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Replaces each requester marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  execute(): Promise<number> {
    return this.erasures.purge(this.graceMs, (user) =>
      this.maintenance.replaceRequester(
        user.userId,
        ReportsDefaults.erasedRequester,
      ),
    );
  }
}
