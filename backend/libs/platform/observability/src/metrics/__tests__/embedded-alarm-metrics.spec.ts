import { FixedClock } from '@platform/kernel/test-utils';
import { LineCollector } from '../../logging/__tests__/utils/line-collector.js';
import { AlarmMetric } from '../alarm-metric.enum.js';
import { EmbeddedAlarmMetrics } from '../embedded-alarm-metrics.js';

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
});
