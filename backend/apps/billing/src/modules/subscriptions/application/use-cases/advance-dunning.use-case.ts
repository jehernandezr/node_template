import { TenantFanOut } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import type { JobContext } from '@platform/kernel';
import { SubscriptionMaintenance } from '../../domain/ports/subscription-maintenance.js';
import { SubscriptionStanding } from '../subscription-standing.js';

/**
 * Suspends past-due subscriptions that exhausted `BILLING_GRACE_DAYS`. A failing tenant does not stop the others: it
 * is logged and reported to the run, and the next run picks it up.
 */
@Injectable()
export class AdvanceDunningUseCase {
  constructor(
    private readonly maintenance: SubscriptionMaintenance,
    private readonly standing: SubscriptionStanding,
    private readonly fanOut: TenantFanOut,
  ) {}

  /**
   * Suspends every overdue subscription, checking the signal between tenants.
   * @param context Run context, with its abort signal, when a job runs it.
   * @throws AbortError if the signal fires in the middle of the run.
   */
  async execute(context?: JobContext): Promise<void> {
    await this.fanOut.each(
      await this.maintenance.pastDueBefore(this.standing.overdueCutoff()),
      (tenantId) => tenantId,
      async (tenantId) => {
        await this.standing.suspendIfOverdue(tenantId);
      },
      context,
      { message: 'overdue subscription not suspended' },
    );
  }
}
