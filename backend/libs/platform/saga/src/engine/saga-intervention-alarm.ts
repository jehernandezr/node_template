import { AlarmMetric, type AlarmMetricsPort } from '@platform/observability';
import type { SagaEvent } from '../model/saga-event.js';
import { SagaEventKind } from '../model/saga-event-kind.enum.js';
import type { SagaEventPublisher } from './saga-event-publisher.js';

/**
 * Counts every saga that stops for a person, in `RequiresIntervention` or `CompensationFailed`, in the alarm counter
 * the service stack watches (ADR 0046). It counts from the in-process events, so a process that dies right after the
 * transition commits does not count it; the saga still waits in the store.
 */
export class SagaInterventionAlarm {
  private static readonly STOPPED: ReadonlySet<SagaEventKind> = new Set([
    SagaEventKind.RequiresIntervention,
    SagaEventKind.CompensationFailed,
  ]);

  constructor(private readonly metrics: AlarmMetricsPort) {}

  /**
   * Subscribes to the events of the engine.
   * @param events Event publisher of the engine.
   * @returns The function that removes the subscription.
   */
  listenTo(events: SagaEventPublisher): () => void {
    return events.subscribe((event) => {
      this.count(event);
    });
  }

  private count(event: SagaEvent): void {
    if (SagaInterventionAlarm.STOPPED.has(event.kind)) {
      this.metrics.count(AlarmMetric.SagasAwaitingIntervention);
    }
  }
}
