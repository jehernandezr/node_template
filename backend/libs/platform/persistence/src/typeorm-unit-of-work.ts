import type {
  TransactionHook,
  TransactionOptions,
  UnitOfWork,
} from '@platform/kernel';
import type { TransactionSession } from './model/transaction-session.js';

/**
 * A transaction that binds to one shard on its first statement: its options, its session once bound and the pending
 * effects.
 */
export class TypeOrmUnitOfWork implements UnitOfWork {
  private readonly commitHooks: TransactionHook[] = [];
  private readonly rollbackHooks: TransactionHook[] = [];
  private binding: Promise<TransactionSession> | undefined;
  private bound: TransactionSession | undefined;

  /**
   * @param options Isolation, read-only intent and statement timeout the session opens with.
   */
  constructor(readonly options: TransactionOptions = {}) {}

  /** Logical shard of the session, empty until the first statement binds the transaction. */
  get database(): string {
    return this.bound?.shard ?? '';
  }

  /** The session of the first statement, or `undefined` before it. */
  get session(): TransactionSession | undefined {
    return this.bound;
  }

  /**
   * Binds the transaction once. The first call opens the session with `open`; every later call, a concurrent one
   * too, gets that same session or that same failure.
   * @param open Opens the session of the first statement.
   * @returns The session.
   */
  bind(open: () => Promise<TransactionSession>): Promise<TransactionSession> {
    this.binding ??= open().then((session) => {
      this.bound = session;
      return session;
    });
    return this.binding;
  }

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
