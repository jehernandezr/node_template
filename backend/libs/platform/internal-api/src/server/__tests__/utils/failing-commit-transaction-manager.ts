import { InMemoryTransactionManager } from '@platform/kernel/test-utils';
import type { UnitOfWork } from '@platform/kernel';

/** Unit of work whose `COMMIT` is lost after the work finished. */
export class FailingCommitTransactionManager extends InMemoryTransactionManager {
  override async runInTransaction<T>(
    fn: (uow: UnitOfWork) => Promise<T>,
  ): Promise<T> {
    await super.runInTransaction(fn);
    throw Object.assign(new Error('connection lost during COMMIT'), {
      code: 'ECONNRESET',
    });
  }
}
