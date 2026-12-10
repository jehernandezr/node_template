import type { TransactionManager } from '@platform/kernel';
import {
  MfaRecoveryStatus,
  type MfaRecovery,
} from '../../domain/mfa-recovery.ts';
import { MfaFactorRepository } from '../../ports/mfa-factor-repository.ts';
import type { TotpFactor } from '../../domain/totp-factor.ts';

/** Second factors and recoveries kept in memory, per user, with a recovery lock tied to the given transactions. */
export class InMemoryMfaFactors extends MfaFactorRepository {
  override forUser(): this {
    return this;
  }

  private readonly totps = new Map<string, TotpFactor>();
  private readonly codes = new Map<string, Set<string>>();
  private readonly recoveries = new Map<string, MfaRecovery>();
  private readonly locks = new Map<string, Promise<void>>();
  /** Runs before each recovery update, as another request acting at that moment would. */
  beforeRecoveryUpdate: () => Promise<void> = () => Promise.resolve();

  constructor(private readonly transactions: TransactionManager) {
    super();
  }

  override async findTotp(userId: string): Promise<TotpFactor | null> {
    return this.totps.get(userId) ?? null;
  }

  override async saveTotp(factor: TotpFactor): Promise<void> {
    this.totps.set(factor.userId, factor);
  }

  override async deleteTotp(userId: string): Promise<void> {
    this.totps.delete(userId);
  }

  override async replaceRecoveryCodes(
    userId: string,
    hashes: readonly string[],
  ): Promise<void> {
    this.codes.set(userId, new Set(hashes));
  }

  override async countRecoveryCodes(userId: string): Promise<number> {
    return this.codes.get(userId)?.size ?? 0;
  }

  override async useRecoveryCode(
    userId: string,
    hash: string,
  ): Promise<boolean> {
    return this.codes.get(userId)?.delete(hash) ?? false;
  }

  /** Waits for the user's previous holder and keeps the lock until the open transaction commits or rolls back. */
  override async lockRecoveries(userId: string): Promise<void> {
    const transaction = this.transactions.current();
    if (transaction === null) {
      throw new Error('lockRecoveries needs an open transaction');
    }
    const previous = this.locks.get(userId) ?? Promise.resolve();
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(
      userId,
      previous.then(() => held),
    );
    transaction.afterCommit(release);
    transaction.afterRollback(release);
    await previous;
  }

  override async insertRecovery(recovery: MfaRecovery): Promise<void> {
    this.recoveries.set(recovery.id, recovery);
  }

  override async findPendingRecovery(
    userId: string,
  ): Promise<MfaRecovery | null> {
    return this.pendingOf(userId);
  }

  private pendingOf(userId: string): MfaRecovery | null {
    return (
      [...this.recoveries.values()].find(
        (recovery) =>
          recovery.userId === userId &&
          recovery.status === MfaRecoveryStatus.Pending,
      ) ?? null
    );
  }

  override async findRecoveryByToken(
    userId: string,
    tokenHash: string,
  ): Promise<MfaRecovery | null> {
    return (
      [...this.recoveries.values()].find(
        (recovery) =>
          recovery.userId === userId && recovery.tokenHash === tokenHash,
      ) ?? null
    );
  }

  override async countRecoveriesSince(
    userId: string,
    since: Date,
  ): Promise<number> {
    return [...this.recoveries.values()].filter(
      (recovery) => recovery.userId === userId && recovery.requestedAt >= since,
    ).length;
  }

  override async updateRecovery(recovery: MfaRecovery): Promise<void> {
    await this.beforeRecoveryUpdate();
    this.recoveries.set(recovery.id, recovery);
  }

  override async deleteRecovery(userId: string, id: string): Promise<void> {
    if (this.recoveries.get(id)?.userId === userId) {
      this.recoveries.delete(id);
    }
  }

  override async cancelPendingRecoveries(userId: string): Promise<number> {
    let cancelled = 0;
    for (const recovery of this.recoveries.values()) {
      if (
        recovery.userId === userId &&
        recovery.status === MfaRecoveryStatus.Pending
      ) {
        this.recoveries.set(recovery.id, {
          ...recovery,
          status: MfaRecoveryStatus.Cancelled,
        });
        cancelled += 1;
      }
    }
    return cancelled;
  }

  override async forget(userId: string): Promise<void> {
    this.totps.delete(userId);
    this.codes.delete(userId);
  }

  /** The stored recoveries of a user. */
  recoveriesOf(userId: string): readonly MfaRecovery[] {
    return [...this.recoveries.values()].filter(
      (recovery) => recovery.userId === userId,
    );
  }
}
