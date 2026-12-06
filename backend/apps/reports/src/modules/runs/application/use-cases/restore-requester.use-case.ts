import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import type { ErasedReportRuns } from '@contracts/reports';
import { ReportsDefaults } from '../../../../shared/constants/reports-defaults.constants.js';
import { ReportRunMaintenance } from '../../domain/ports/report-run-maintenance.js';

/** Undoes `EraseRequesterUseCase`: gives the user back the runs where the erased requester still stands. */
@Injectable()
export class RestoreRequesterUseCase {
  constructor(private readonly maintenance: ReportRunMaintenance) {}

  /**
   * Puts the user back as requester of the reported runs. Repeating it changes nothing.
   * @param user User to restore.
   * @param erased Runs the erase changed.
   * @returns How many runs changed.
   */
  execute(user: UserRef, erased: readonly ErasedReportRuns[]): Promise<number> {
    return this.maintenance.restoreRequester(
      user,
      ReportsDefaults.erasedRequester,
      erased,
    );
  }
}
