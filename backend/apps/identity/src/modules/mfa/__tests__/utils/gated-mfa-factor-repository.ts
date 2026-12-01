import type { MfaRecovery } from '../../domain/mfa-recovery.js';
import { TypeOrmMfaFactorRepository } from '../../infrastructure/persistence/typeorm-mfa-factor.repository.js';

/**
 * `TypeOrmMfaFactorRepository` that holds the first pending recovery lookup until a second start reaches the
 * repository, through the recovery lock or a lookup of its own. Two racing starts then overlap: without the lock both
 * look up before either inserts.
 */
export class GatedMfaFactorRepository extends TypeOrmMfaFactorRepository {
  private lookups = 0;
  private arrived = (): void => undefined;
  private readonly second = new Promise<void>((resolve) => {
    this.arrived = resolve;
  });

  /** Signals that another start arrived, then takes the lock. */
  override async lockRecoveries(userId: string): Promise<void> {
    if (this.lookups > 0) {
      this.arrived();
    }
    await super.lockRecoveries(userId);
  }

  /** Holds the first lookup until a second start arrives, then reads. */
  override async findPendingRecovery(
    userId: string,
  ): Promise<MfaRecovery | undefined> {
    this.lookups += 1;
    if (this.lookups === 1) {
      await this.second;
    } else {
      this.arrived();
    }
    return super.findPendingRecovery(userId);
  }
}
