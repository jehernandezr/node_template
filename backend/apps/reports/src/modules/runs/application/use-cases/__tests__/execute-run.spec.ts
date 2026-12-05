import {
  ReportFormat,
  ReportGranularity,
  ReportRunStatus,
  ReportsErrorCode,
  ReportsEvent,
  ReportType,
} from '@contracts/reports';
import { RunsHarness } from '../../../__tests__/utils/index.js';

const REQUEST = {
  type: ReportType.TasksByStatus,
  format: ReportFormat.Json,
  params: {
    from: '2026-11-01',
    to: '2026-11-15',
    granularity: ReportGranularity.Day,
  },
};

async function queued(harness: RunsHarness): Promise<string> {
  const { runId } = await harness.create().execute(harness.member, REQUEST);
  harness.bus.messages.length = 0;
  return runId;
}

describe('ExecuteRunUseCase', () => {
  it('computes the rows, stores the result and announces the ready run', async () => {
    const harness = new RunsHarness();
    const runId = await queued(harness);

    await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });

    expect(harness.runs.stateOf(runId)?.status).toBe(ReportRunStatus.Ready);
    expect(harness.results.saved.get(runId)?.rows).toEqual([
      { cells: ['done', '3'] },
    ]);
    expect(harness.bus.messages).toEqual([
      expect.objectContaining({
        type: ReportsEvent.RunCompleted,
        data: expect.objectContaining({ runId, status: ReportRunStatus.Ready }),
      }),
    ]);
  });

  it('fails a run whose result exceeds the size limit without storing it', async () => {
    const harness = new RunsHarness();
    harness.definitions.tasks.rowsToReturn = Array.from(
      { length: 200 },
      (_, index) => ({ cells: [`status ${index}`, `${index}`] }),
    );
    const runId = await queued(harness);

    await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });

    expect(harness.runs.stateOf(runId)).toMatchObject({
      status: ReportRunStatus.Failed,
      failureCode: ReportsErrorCode.ResultTooLarge,
    });
    expect(harness.results.saved.has(runId)).toBe(false);
  });

  it('does nothing for a run that is already finished, so a redelivered command computes it once', async () => {
    const harness = new RunsHarness();
    const runId = await queued(harness);
    await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });
    harness.bus.messages.length = 0;

    await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });

    expect(harness.bus.messages).toEqual([]);
  });

  it('fails a run whose definition throws a permanent error and announces the failed run', async () => {
    const harness = new RunsHarness();
    harness.definitions.tasks.failure = new Error('projection is corrupt');
    const runId = await queued(harness);

    await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });

    expect(harness.runs.stateOf(runId)).toMatchObject({
      status: ReportRunStatus.Failed,
      failureCode: ReportsErrorCode.RunComputationFailed,
      completedAt: harness.clock.now(),
    });
    expect(harness.results.saved.has(runId)).toBe(false);
    expect(harness.bus.messages).toEqual([
      expect.objectContaining({
        type: ReportsEvent.RunCompleted,
        data: expect.objectContaining({
          runId,
          status: ReportRunStatus.Failed,
        }),
      }),
    ]);
  });

  it('leaves a run whose definition fails transiently running for the retry of its command', async () => {
    const harness = new RunsHarness();
    harness.definitions.tasks.failure = Object.assign(new Error('reset'), {
      code: 'ECONNRESET',
    });
    const runId = await queued(harness);

    await expect(
      harness.execute().execute({ tenantId: RunsHarness.TENANT, runId }),
    ).rejects.toThrow('reset');

    expect(harness.runs.stateOf(runId)?.status).toBe(ReportRunStatus.Running);
    expect(harness.bus.messages).toEqual([]);
  });

  describe('abandon', () => {
    it('fails a run still pending in the version the deadline check read, and announces it', async () => {
      const harness = new RunsHarness();
      const runId = await queued(harness);
      const version = harness.runs.stateOf(runId)?.version ?? 0;

      const failed = await harness
        .execute()
        .abandon(RunsHarness.TENANT, runId, version);

      expect(failed).toBe(true);
      expect(harness.runs.stateOf(runId)).toMatchObject({
        status: ReportRunStatus.Failed,
        failureCode: ReportsErrorCode.RunTimedOut,
      });
      expect(harness.bus.messages).toEqual([
        expect.objectContaining({
          type: ReportsEvent.RunCompleted,
          data: expect.objectContaining({
            runId,
            status: ReportRunStatus.Failed,
          }),
        }),
      ]);
    });

    it('keeps a run a worker picked up again after the deadline check read it', async () => {
      const harness = new RunsHarness();
      const runId = await queued(harness);
      const readVersion = harness.runs.stateOf(runId)?.version ?? 0;
      const pickedUp = await harness.runs.find(runId);
      pickedUp?.start();
      if (pickedUp !== undefined) await harness.runs.update(pickedUp);

      const failed = await harness
        .execute()
        .abandon(RunsHarness.TENANT, runId, readVersion);

      expect(failed).toBe(false);
      expect(harness.runs.stateOf(runId)?.status).toBe(ReportRunStatus.Running);
      expect(harness.bus.messages).toEqual([]);
    });

    it('leaves a finished run as it is', async () => {
      const harness = new RunsHarness();
      const runId = await queued(harness);
      await harness.execute().execute({ tenantId: RunsHarness.TENANT, runId });
      harness.bus.messages.length = 0;
      const version = harness.runs.stateOf(runId)?.version ?? 0;

      const failed = await harness
        .execute()
        .abandon(RunsHarness.TENANT, runId, version);

      expect(failed).toBe(false);
      expect(harness.runs.stateOf(runId)?.status).toBe(ReportRunStatus.Ready);
      expect(harness.bus.messages).toEqual([]);
    });
  });
});
