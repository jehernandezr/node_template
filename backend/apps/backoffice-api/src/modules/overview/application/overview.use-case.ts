import { Injectable } from '@nestjs/common';
import type { BackofficeOverview } from '@contracts/backoffice-api';
import { DeadLetterQueues } from '@platform/messaging';
import { RegionCounts } from '../ports/region-counts.ts';

/** Reads the counts of the backoffice overview from identity, the sagas service and the dead-letter queues. */
@Injectable()
export class OverviewUseCase {
  constructor(
    private readonly counts: RegionCounts,
    private readonly deadLetters: DeadLetterQueues,
  ) {}

  /**
   * The counts of the region, read in parallel.
   * @returns Tenants, sagas that need a person and dead-lettered messages.
   */
  async execute(): Promise<BackofficeOverview> {
    const [tenants, sagas, queues] = await Promise.all([
      this.counts.tenants(),
      this.counts.sagasNeedingIntervention(),
      this.deadLetters.list(),
    ]);
    return {
      tenants: tenants.tenants,
      tenantsPartial: tenants.partial,
      sagasNeedingIntervention: sagas,
      deadLetterMessages: queues.queues.reduce(
        (sum, queue) => sum + queue.messages,
        0,
      ),
    };
  }
}
