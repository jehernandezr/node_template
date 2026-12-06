import { Injectable } from '@nestjs/common';
import { TransactionManager } from '@platform/kernel';
import type { UserRef } from '../../../../shared/types/user-ref.type.js';
import { UserRepository } from '../../domain/ports/user.repository.js';

/** Remembers the user's last tenant: the next sign-in opens there. */
@Injectable()
export class SetLastTenantUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * Records the last tenant the user worked in, used as the default at sign-in.
   * @param ref User.
   * @param tenantId Last tenant.
   */
  async execute(ref: UserRef, tenantId: string): Promise<void> {
    await this.transactions.runInTransaction(async () => {
      const user = await this.users.forUser(ref).find(ref.userId);
      if (user === undefined || user.snapshot().lastTenantId === tenantId) {
        return;
      }
      user.setLastTenant(tenantId);
      await this.users.forUser(ref).update(user);
    });
  }
}
