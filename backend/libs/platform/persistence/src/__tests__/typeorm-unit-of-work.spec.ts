import type { TransactionSession } from '../model/transaction-session.ts';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work.ts';
import { StubDataSource } from './utils/doubles/stub-data-source.ts';

/** Opens a stub session on one shard and counts how many times it was asked to. */
class CountingSessionOpener {
  opened = 0;

  /**
   * Opens a session on `svc_shard_a`.
   * @returns The session.
   */
  open(): Promise<TransactionSession> {
    this.opened += 1;
    const dataSource = new StubDataSource('svc_shard_a');
    return Promise.resolve({
      shard: 'svc_shard_a',
      runner: dataSource.createQueryRunner(),
    });
  }
}

describe('TypeOrmUnitOfWork', () => {
  describe('before its first statement', () => {
    it('has no session and no database', () => {
      const uow = new TypeOrmUnitOfWork();

      expect(uow.session).toBeNull();
      expect(uow.database).toBe('');
    });
  });

  describe('when statements bind it at the same time', () => {
    it('opens one session and hands it to all of them', async () => {
      const uow = new TypeOrmUnitOfWork();
      const opener = new CountingSessionOpener();

      const sessions = await Promise.all([
        uow.bind(() => opener.open()),
        uow.bind(() => opener.open()),
      ]);

      expect(opener.opened).toBe(1);
      expect(sessions[1]).toBe(sessions[0]);
      expect(uow.session).toBe(sessions[0]);
      expect(uow.database).toBe('svc_shard_a');
    });
  });

  describe('when commit hooks are registered', () => {
    it('hands them out in registration order and then empties the list', () => {
      const uow = new TypeOrmUnitOfWork();
      const events: string[] = [];
      uow.afterCommit(() => {
        events.push('first');
      });
      uow.afterCommit(() => {
        events.push('second');
      });

      const taken = uow.takeCommitHooks();
      taken.forEach((hook) => hook());

      expect(events).toEqual(['first', 'second']);
      expect(uow.takeCommitHooks()).toEqual([]);
    });
  });

  describe('when rollback hooks are registered', () => {
    it('hands them out in registration order and then empties the list', () => {
      const uow = new TypeOrmUnitOfWork();
      const events: string[] = [];
      uow.afterRollback(() => {
        events.push('first');
      });
      uow.afterRollback(() => {
        events.push('second');
      });

      const taken = uow.takeRollbackHooks();
      taken.forEach((hook) => hook());

      expect(events).toEqual(['first', 'second']);
      expect(uow.takeRollbackHooks()).toEqual([]);
    });

    it('keeps commit hooks apart from rollback hooks', () => {
      const uow = new TypeOrmUnitOfWork();
      uow.afterCommit(() => undefined);

      expect(uow.takeRollbackHooks()).toEqual([]);
      expect(uow.takeCommitHooks()).toHaveLength(1);
    });
  });
});
