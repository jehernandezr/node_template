import type { MfaRecovery } from '../../domain/mfa-recovery.js';
import { TypeOrmMfaFactorRepository } from '../../infrastructure/persistence/typeorm-mfa-factor.repository.js';
import { SecondStartGate } from './second-start-gate.js';

/**
 * `TypeOrmMfaFactorRepository` that holds the first pending recovery lookup until a second start reaches the
 * repository (`SecondStartGate`). Two racing starts then overlap: without the lock both look up before either inserts.
 */
export class GatedMfaFactorRepository extends TypeOrmMfaFactorRepository {
  private readonly gate = new SecondStartGate();

  /** Tells the gate a start arrived, then takes the lock. */
  override async lockRecoveries(userId: string): Promise<void> {
    this.gate.locking();
    await super.lockRecoveries(userId);
  }

  /** Waits at the gate if it is the first lookup, then reads. */
  override async findPendingRecovery(
    userId: string,
  ): Promise<MfaRecovery | undefined> {
    await this.gate.lookingUp();
    return super.findPendingRecovery(userId);
  }
}
