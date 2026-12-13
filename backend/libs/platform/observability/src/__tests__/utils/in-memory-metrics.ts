import type { MetricAttributes } from '../../metrics/metric-attributes.ts';
import { MetricsPort } from '../../metrics/metrics.port.ts';

/** Instrument kind of a measurement. */
export enum MeasurementType {
  Counter = 'counter',
  Histogram = 'histogram',
}

/** A measurement stored by `InMemoryMetrics`. */
export interface RecordedMeasurement {
  readonly type: MeasurementType;
  readonly name: string;
  readonly value: number;
  readonly attributes: MetricAttributes;
}

/** Stores measurements in memory, for tests. */
export class InMemoryMetrics extends MetricsPort {
  readonly measurements: RecordedMeasurement[] = [];

  override increment(
    name: string,
    attributes: MetricAttributes = {},
    value = 1,
  ): void {
    this.measurements.push({
      type: MeasurementType.Counter,
      name,
      value,
      attributes,
    });
  }

  override record(
    name: string,
    value: number,
    attributes: MetricAttributes = {},
  ): void {
    this.measurements.push({
      type: MeasurementType.Histogram,
      name,
      value,
      attributes,
    });
  }

  /** Counter increments, in the order they arrived. */
  get increments(): RecordedMeasurement[] {
    return this.of(MeasurementType.Counter);
  }

  /** Histogram measurements, in the order they arrived. */
  get records(): RecordedMeasurement[] {
    return this.of(MeasurementType.Histogram);
  }

  /** Sum of a counter, optionally filtered by attributes. */
  total(name: string, where: MetricAttributes = {}): number {
    return this.increments
      .filter(
        (increment) =>
          increment.name === name &&
          Object.entries(where).every(
            ([key, value]) => increment.attributes[key] === value,
          ),
      )
      .reduce((sum, increment) => sum + increment.value, 0);
  }

  private of(type: MeasurementType): RecordedMeasurement[] {
    return this.measurements.filter((measurement) => measurement.type === type);
  }
}
