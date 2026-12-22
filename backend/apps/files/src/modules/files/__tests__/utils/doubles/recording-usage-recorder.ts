import type { UsageMetric } from '@contracts/billing';
import { UsageRecorder } from '@platform/metering';

/** A usage recorder that keeps what it was told, in order. */
export class RecordingUsageRecorder extends UsageRecorder {
  readonly recorded: {
    tenantId: string;
    metric: UsageMetric;
    quantity: number;
  }[] = [];

  override async record(
    tenantId: string,
    metric: UsageMetric,
    quantity = 1,
  ): Promise<void> {
    this.recorded.push({ tenantId, metric, quantity });
  }
}
