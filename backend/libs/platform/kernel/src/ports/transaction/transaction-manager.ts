/** Effect that runs after the commit (or the rollback). */
export type TransactionHook = () => Promise<void> | void;

/**
 * Unit of work: an open transaction on a logical database. It does not expose
 * the database session; the adapter that needs it (a repository, the
 * outbox) takes it from its own `TransactionManager`.
 */
export interface UnitOfWork {
  /** Name of the logical database (the shard) where the transaction lives. */
  readonly database: string;
  /**
   * Registers an effect for after the commit: publishing events, invalidating
   * cache, notifying another process. It runs outside the transaction, in
   * registration order. If it fails, it is reported and does not undo the commit.
   */
  afterCommit(hook: TransactionHook): void;
  /** Registers an effect that runs only if the transaction is rolled back. */
  afterRollback(hook: TransactionHook): void;
}

/** Isolation level of a transaction. */
export enum IsolationLevel {
  ReadCommitted = 'READ COMMITTED',
  RepeatableRead = 'REPEATABLE READ',
  Serializable = 'SERIALIZABLE',
}

/** Options of `TransactionManager.runInTransaction`. */
export interface TransactionOptions {
  readonly isolation?: IsolationLevel;
  readonly readOnly?: boolean;
  /** Maximum duration of each statement in the transaction. Without a value, the database default is used. */
  readonly statementTimeoutMs?: number;
}

/**
 * Transaction port (Unit of Work). Used by the use cases, the internal
 * router (saving the result with the effects) and the message bus (the
 * outbox in the same transaction).
 *
 * - `runInTransaction(fn)` opens a transaction, or joins the one already
 *   open on the same database (the options of the outer one win).
 * - If `fn` throws, the transaction is rolled back and the error propagates as is.
 * - `afterCommit` outside a transaction runs the effect immediately, because
 *   there is nothing to wait for.
 *
 * All its members are public and abstract, so an object literal with
 * those methods still works as a test double.
 */
export abstract class TransactionManager<U extends UnitOfWork = UnitOfWork> {
  /**
   * Runs `fn` in a transaction, or joins the open one.
   * @param fn Work with the unit of work.
   * @param options Isolation and intent.
   * @returns What `fn` returns.
   */
  abstract runInTransaction<T>(
    fn: (uow: U) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T>;

  /**
   * The unit of work open in this async context, if there is one.
   * @returns The unit of work, or `null`.
   */
  abstract current(): U | null;

  /**
   * Tells whether a transaction is open in this async context.
   * @returns `true` when open.
   */
  abstract isInTransaction(): boolean;

  /**
   * Runs an effect after the open transaction commits, or now without one.
   * @param hook Effect to run.
   */
  abstract afterCommit(hook: TransactionHook): void;
}
