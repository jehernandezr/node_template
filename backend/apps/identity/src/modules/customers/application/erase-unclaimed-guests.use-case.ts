import { Injectable } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { TenantsFacade } from '../../tenants/index.ts';
import { CustomerGuestRetention } from '../ports/customer-guest-retention.ts';

/**
 * Erases the email and name of the guests nobody claimed once their business's `customerGuestRetentionDays` passed.
 * A business without a retention keeps them. What the guest bought stays with its id in each service.
 */
@Injectable()
export class EraseUnclaimedGuestsUseCase {
  constructor(
    private readonly tenants: TenantsFacade,
    private readonly retention: CustomerGuestRetention,
    private readonly clock: Clock,
  ) {}

  /**
   * Erases the guests past their business's retention.
   * @returns How many guests were erased.
   */
  async execute(): Promise<number> {
    const retentions = await this.tenants.guestRetentions();
    return retentions.length === 0
      ? 0
      : this.retention.eraseUnclaimed(retentions, this.clock.now());
  }
}
