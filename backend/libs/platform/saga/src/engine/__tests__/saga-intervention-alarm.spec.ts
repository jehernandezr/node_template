import { AlarmMetric } from '@platform/observability';
import { RecordingAlarmMetrics } from '@platform/observability/test-utils';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.js';
import { SagaEventKind } from '../../model/saga-event-kind.enum.js';
import { SagaEventPublisher } from '../saga-event-publisher.js';
import { SagaInterventionAlarm } from '../saga-intervention-alarm.js';

describe('SagaInterventionAlarm', () => {
  const instance = SagaInstanceBuilder.aSaga().build();

  it('counts each saga that stops for a person and nothing else', async () => {
    const metrics = new RecordingAlarmMetrics();
    const events = new SagaEventPublisher();
    new SagaInterventionAlarm(metrics).listenTo(events);

    for (const kind of Object.values(SagaEventKind)) {
      events.publish(kind, instance);
    }
    await new Promise((resolve) => setImmediate(resolve));

    expect(metrics.counts).toEqual([
      AlarmMetric.SagasAwaitingIntervention,
      AlarmMetric.SagasAwaitingIntervention,
    ]);
  });

  it('stops counting once the subscription is removed', () => {
    const metrics = new RecordingAlarmMetrics();
    const events = new SagaEventPublisher();
    const stop = new SagaInterventionAlarm(metrics).listenTo(events);

    stop();
    events.publish(SagaEventKind.RequiresIntervention, instance);

    expect(metrics.counts).toEqual([]);
  });
});
