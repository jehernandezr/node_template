import { FixedClock } from '@platform/kernel/test-utils';
import { LineCollector } from '../../logging/__tests__/utils/line-collector.ts';
import { AlarmDimension, AlarmMetric } from '../alarm-metric.enum.ts';
import { EmbeddedAlarmMetrics } from '../embedded-alarm-metrics.ts';

describe('EmbeddedAlarmMetrics', () => {
  it('writes one embedded metric format line per count, in the Platform namespace with the Service dimension', () => {
    const lines = new LineCollector();
    const metrics = new EmbeddedAlarmMetrics(
      'billing',
      new FixedClock(new Date('2026-11-29T10:00:00.000Z')),
      lines,
    );

    metrics.count(AlarmMetric.SagasAwaitingIntervention);

    expect(lines.chunks).toHaveLength(1);
    expect(lines.chunks[0]?.endsWith('\n')).toBe(true);
    expect(lines.parsed()).toEqual([
      {
        _aws: {
          Timestamp: Date.parse('2026-11-29T10:00:00.000Z'),
          CloudWatchMetrics: [
            {
              Namespace: 'Platform',
              Dimensions: [['Service']],
              Metrics: [{ Name: 'SagasAwaitingIntervention', Unit: 'Count' }],
            },
          ],
        },
        Service: 'billing',
        SagasAwaitingIntervention: 1,
      },
    ]);
  });

  it('also publishes a counter with extra dimensions by service and those dimensions', () => {
    const lines = new LineCollector();
    const metrics = new EmbeddedAlarmMetrics(
      'notifications',
      new FixedClock(new Date('2026-12-03T10:00:00.000Z')),
      lines,
    );

    metrics.count(AlarmMetric.ScheduledJobFailures, {
      [AlarmDimension.Job]: 'notifications.retry-deliveries',
    });

    expect(lines.parsed()).toEqual([
      {
        _aws: {
          Timestamp: Date.parse('2026-12-03T10:00:00.000Z'),
          CloudWatchMetrics: [
            {
              Namespace: 'Platform',
              Dimensions: [['Service'], ['Service', 'Job']],
              Metrics: [{ Name: 'ScheduledJobFailures', Unit: 'Count' }],
            },
          ],
        },
        Service: 'notifications',
        Job: 'notifications.retry-deliveries',
        ScheduledJobFailures: 1,
      },
    ]);
  });
});
