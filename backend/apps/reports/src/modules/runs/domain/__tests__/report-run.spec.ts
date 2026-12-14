import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { DurationMs } from '@platform/kernel';
import {
  ReportFormat,
  ReportGranularity,
  ReportRunStatus,
  ReportsErrorCode,
  ReportType,
} from '@contracts/reports';
import { ReportRun } from '../report-run.ts';

const ids = new SequentialIdGenerator();

const NOW = new FixedClock().now();

const queued = () =>
  ReportRun.request({
    id: ids.next().toString(),
    type: ReportType.TasksByStatus,
    format: ReportFormat.Csv,
    params: {
      from: '2026-11-01',
      to: '2026-11-30',
      granularity: ReportGranularity.Day,
    },
    requestedBy: {
      userId: ids.next().toString(),
      homeTenantId: ids.next().toString(),
    },
    now: NOW,
  });

describe('ReportRun', () => {
  it('stays pending while queued or running', () => {
    const run = queued();
    const before = run.isPending();
    run.start();

    expect([before, run.isPending()]).toEqual([true, true]);
  });

  it('hands out its result until it expires', () => {
    const run = queued();
    run.complete(20, NOW, 30 * DurationMs.Day);

    expect(run.snapshot()).toMatchObject({
      status: ReportRunStatus.Ready,
      expiresAt: new Date(NOW.getTime() + 30 * DurationMs.Day),
    });
    expect(() =>
      run.assertReady(new Date(NOW.getTime() + DurationMs.Day)),
    ).not.toThrow();
    expect(() =>
      run.assertReady(new Date(NOW.getTime() + 30 * DurationMs.Day)),
    ).toThrow(expect.objectContaining({ code: ReportsErrorCode.RunExpired }));
  });

  it('has no result to hand out while queued or after failing', () => {
    const run = queued();
    const whileQueued = () => run.assertReady(NOW);
    run.fail(ReportsErrorCode.ResultTooLarge, NOW);

    expect(whileQueued).toThrow(
      expect.objectContaining({ code: ReportsErrorCode.RunNotReady }),
    );
    expect(run.isPending()).toBe(false);
    expect(() => run.assertReady(NOW)).toThrow(
      expect.objectContaining({ code: ReportsErrorCode.RunNotReady }),
    );
  });
});
