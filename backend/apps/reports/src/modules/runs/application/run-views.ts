import type { UserRef } from '@contracts/platform';
import { ReportsDefaults } from '../../../shared/constants/reports-defaults.constants.ts';
import type {
  ReportResult,
  ReportRunDetail,
  ReportRunSummary,
} from '@contracts/reports';
import type { ReportRunState } from '../domain/report-run.ts';

/** The run as the contract publishes it. Pure utility. */
export class RunViews {
  /**
   * Builds the list row of a run.
   * @param state Stored run.
   * @returns The summary.
   */
  static summary(state: ReportRunState): ReportRunSummary {
    return {
      id: state.id,
      type: state.type,
      status: state.status,
      format: state.format,
      params: state.params,
      requestedBy: RunViews.requesterOf(state),
      createdAt: state.createdAt.toISOString(),
      completedAt: state.completedAt?.toISOString() ?? null,
      expiresAt: state.expiresAt?.toISOString() ?? null,
    };
  }

  /**
   * Shapes a stored run for the API, with its result only once it is ready.
   * @param state Stored run.
   * @param result Its result when ready.
   * @returns The detail.
   */
  static detail(
    state: ReportRunState,
    result: ReportResult | undefined,
  ): ReportRunDetail {
    return { ...RunViews.summary(state), result: result ?? null };
  }

  /**
   * The requester as the run shows it: the erased requester while the real one is hidden.
   * @param state Run state.
   * @returns The requester to show.
   */
  static requesterOf(state: ReportRunState): UserRef {
    return state.requesterErased === true
      ? { ...ReportsDefaults.erasedRequester }
      : state.requestedBy;
  }
}
