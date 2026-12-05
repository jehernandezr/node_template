import {
  ReportRunRepository,
  type ReportRunPageRequest,
} from '../../domain/ports/report-run.repository.js';
import { ReportRun } from '../../domain/report-run.js';

/**
 * Runs of one tenant kept in memory as snapshots. Each write raises the version, as the database does, and a run can be
 * made unreadable to stand for a shard that does not answer.
 */
export class InMemoryRuns extends ReportRunRepository {
  private readonly stored = new Map<string, ReportRun>();
  private readonly unreadable = new Set<string>();

  override async insert(run: ReportRun): Promise<void> {
    this.save(run, 1);
  }

  override async find(runId: string): Promise<ReportRun | undefined> {
    if (this.unreadable.has(runId)) {
      throw new Error(`run ${runId} cannot be read`);
    }
    const run = this.stored.get(runId);
    return run === undefined ? undefined : ReportRun.rehydrate(run.snapshot());
  }

  override async update(run: ReportRun): Promise<ReportRun> {
    return this.save(run, (run.snapshot().version ?? 0) + 1);
  }

  /**
   * Makes every later read of the run fail.
   * @param runId Run that can no longer be read.
   */
  failReads(runId: string): void {
    this.unreadable.add(runId);
  }

  override async page(
    request: ReportRunPageRequest,
  ): Promise<readonly ReportRun[]> {
    return [...this.stored.values()]
      .map((run) => run.snapshot())
      .filter(
        (state) =>
          (request.type === undefined || state.type === request.type) &&
          (request.status === undefined || state.status === request.status) &&
          (request.afterId === undefined || state.id < request.afterId),
      )
      .sort((left, right) => right.id.localeCompare(left.id))
      .slice(0, request.limit)
      .map((state) => ReportRun.rehydrate(state));
  }

  private save(run: ReportRun, version: number): ReportRun {
    const saved = ReportRun.rehydrate({ ...run.snapshot(), version });
    this.stored.set(saved.snapshot().id, saved);
    return ReportRun.rehydrate(saved.snapshot());
  }

  /** The stored state of a run. */
  stateOf(runId: string) {
    return this.stored.get(runId)?.snapshot();
  }
}
