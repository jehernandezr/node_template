import { TransactionManager, type TransactionHook } from '@platform/kernel';
import { FakeUnitOfWork } from './fake-unit-of-work.ts';

/**
 * Test transaction manager. An open transaction is a stack of
 * units: a nested call joins the one already open.
 */
export class FakeTransactionManager extends TransactionManager<FakeUnitOfWork> {
  private readonly open: FakeUnitOfWork[] = [];

  override async runInTransaction<T>(
    fn: (uow: FakeUnitOfWork) => Promise<T>,
  ): Promise<T> {
    const joined = this.current();
    if (joined !== null) {
      return fn(joined);
    }
    const unit = new FakeUnitOfWork();
    this.open.push(unit);
    let result: T;
    try {
      result = await fn(unit);
    } catch (error) {
      this.open.pop();
      await unit.rollback();
      throw error;
    }
    this.open.pop();
    await unit.commit();
    return result;
  }

  override current(): FakeUnitOfWork | null {
    return this.open[this.open.length - 1] ?? null;
  }

  override isInTransaction(): boolean {
    return this.current() !== null;
  }

  override afterCommit(hook: TransactionHook): void {
    const unit = this.current();
    if (unit !== null) {
      unit.afterCommit(hook);
      return;
    }
    hook();
  }
}
