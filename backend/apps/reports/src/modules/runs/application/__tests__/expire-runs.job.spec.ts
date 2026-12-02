import {
  ReportFormat,
  ReportGranularity,
  ReportRunStatus,
  ReportsErrorCode,
  ReportType,
} from '@contracts/reports';
import {
  RunsHarness,
  StalledRunsMaintenance,
} from '../../__tests__/utils/index.js';

const REQUEST = {
  type: ReportType.TasksByStatus,
  format: ReportFormat.Json,
  params: {
    from: '2026-11-01',
    to: '2026-11-15',
    granularity: ReportGranularity.Day,
  },
};

describe('ExpireRunsJob', () => {
  it('fails the runs stalled for the deadline, asking for those older than an hour', async () => {
    const harness = new RunsHarness();
    const { runId } = await harness.create().execute(harness.member, REQUEST);
    const maintenance = new StalledRunsMaintenance([
      {
        tenantId: RunsHarness.TENANT,
        runId,
        version: harness.runs.stateOf(runId)?.version ?? 0,
      },
    ]);

    await harness.expireJob(maintenance).run();

    expect(maintenance.cutoffs).toEqual([
      new Date(harness.clock.now().getTime() - 60 * 60_000),
    ]);
    expect(harness.runs.stateOf(runId)).toMatchObject({
      status: ReportRunStatus.Failed,
      failureCode: ReportsErrorCode.RunTimedOut,
    });
  });

  it('logs a run it could not fail and goes on with the next one', async () => {
    const harness = new RunsHarness();
    const first = await harness.create().execute(harness.member, REQUEST);
    const second = await harness.create().execute(harness.member, REQUEST);
    const stalled = [first.runId, second.runId].map((runId) => ({
      tenantId: RunsHarness.TENANT,
      runId,
      version: harness.runs.stateOf(runId)?.version ?? 0,
    }));
    harness.runs.failReads(first.runId);

    await harness.expireJob(new StalledRunsMaintenance(stalled)).run();

    expect(harness.logger.lines).toEqual([
      expect.objectContaining({
        message: 'stalled report run not failed',
        fields: expect.objectContaining({ runId: first.runId }),
      }),
    ]);
    expect(harness.runs.stateOf(second.runId)?.status).toBe(
      ReportRunStatus.Failed,
    );
  });
});
