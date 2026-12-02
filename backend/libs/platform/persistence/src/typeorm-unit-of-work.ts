import type { TransactionHook, UnitOfWork } from '@platform/kernel';
import type { EntityManager, QueryRunner } from 'typeorm';

/**
 * A transaction open on a shard: its `QueryRunner`, its `EntityManager`, the pending effects and the tenant it was
 * admitted for through the relocation barrier, if any.
 */
export class TypeOrmUnitOfWork implements UnitOfWork {
  private readonly commitHooks: TransactionHook[] = [];
  private readonly rollbackHooks: TransactionHook[] = [];

  constructor(
    readonly database: string,
    readonly manager: EntityManager,
    readonly queryRunner: QueryRunner,
    readonly admittedTenant?: string,
  ) {}

  /**
   * Queues an effect to run once the transaction commits.
   * @param hook Effect to run.
   */
  afterCommit(hook: TransactionHook): void {
    this.commitHooks.push(hook);
  }

  /**
   * Queues an effect to run once the transaction rolls back.
   * @param hook Effect to run.
   */
  afterRollback(hook: TransactionHook): void {
    this.rollbackHooks.push(hook);
  }

  /**
   * Returns and clears the after-commit effects, in registration order.
   * @returns The hooks.
   */
  takeCommitHooks(): readonly TransactionHook[] {
    return this.commitHooks.splice(0);
  }

  /**
   * Returns and clears the after-rollback effects, in registration order.
   * @returns The hooks.
   */
  takeRollbackHooks(): readonly TransactionHook[] {
    return this.rollbackHooks.splice(0);
  }
}
