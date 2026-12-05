import type { ReportResult } from '@contracts/reports';
import { ReportResultStore } from '../../domain/ports/report-result-store.js';

/** Report results kept in memory, whose discard of a run can be made to fail once. */
export class InMemoryResults extends ReportResultStore {
  readonly saved = new Map<string, ReportResult>();
  private readonly failing = new Set<string>();

  override async save(runId: string, result: ReportResult): Promise<void> {
    this.saved.set(runId, result);
  }

  override async load(runId: string): Promise<ReportResult | undefined> {
    return this.saved.get(runId);
  }

  override async discard(runId: string): Promise<void> {
    if (this.failing.delete(runId)) {
      throw new Error(`result of ${runId} not discarded`);
    }
    this.saved.delete(runId);
  }

  /**
   * Makes the next discard of a run fail.
   * @param runId Run whose next discard fails.
   */
  failNextDiscard(runId: string): void {
    this.failing.add(runId);
  }
}
