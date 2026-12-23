import { Decimal, DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  ExceptionStatus,
  MovementSide,
  ReconciliationExceptions,
  type Movement,
} from '@platform/reconciliation';
import { TypeOrmReconciliationExceptions } from '../stores/typeorm-reconciliation-exceptions.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);
const ids = new SequentialIdGenerator();
const NOW = new FixedClock().now();
const later = (ms: number) => new Date(NOW.getTime() + ms);

const movement = (amount: string): Movement => ({
  movementId: ids.next().toString(),
  amount: Decimal.parse(amount),
  currency: 'COP',
  date: NOW,
  reference: 'batch-7',
  counterparty: null,
});

runtime.describeIfAvailable(
  'TypeOrmReconciliationExceptions over PostgreSQL',
  () => {
    const database = new PlatformTestDatabase();
    let exceptions: TypeOrmReconciliationExceptions;

    beforeAll(async () => {
      await database.start();
    });

    afterAll(async () => {
      await database.stop();
    });

    beforeEach(async () => {
      await database.truncateAll();
      exceptions = new TypeOrmReconciliationExceptions(
        database.catalogManagers,
        new SequentialIdGenerator(),
      );
    });

    it('opens one exception per unmatched movement of a run, keeping its amount exactly', async () => {
      const payment = movement('100.50');
      const deposit = movement('90');
      const result = {
        matches: [],
        unmatchedInternal: [payment],
        unmatchedExternal: [deposit],
      };

      await expect(exceptions.record('bank-12', result, NOW)).resolves.toEqual({
        opened: 2,
        closed: 0,
      });
      await expect(
        exceptions.record('bank-12', result, later(DurationMs.Hour)),
      ).resolves.toEqual({ opened: 0, closed: 0 });

      const open = await exceptions.open(10);
      expect(open.map((exception) => exception.side)).toEqual([
        MovementSide.Internal,
        MovementSide.External,
      ]);
      expect(open[0]?.movement).toEqual(payment);
    });

    it('closes the exceptions a later run of the same name matched', async () => {
      const payment = movement('100');
      await exceptions.record(
        'bank-12',
        { matches: [], unmatchedInternal: [payment], unmatchedExternal: [] },
        NOW,
      );

      await expect(
        exceptions.record(
          'bank-12',
          {
            matches: [
              {
                ruleId: 'exact',
                internalIds: [payment.movementId],
                externalIds: [ids.next().toString()],
                difference: Decimal.zero(),
              },
            ],
            unmatchedInternal: [],
            unmatchedExternal: [],
          },
          later(DurationMs.Day),
        ),
      ).resolves.toEqual({ opened: 0, closed: 1 });
      await expect(exceptions.open(10)).resolves.toEqual([]);
    });

    it('assigns and resolves only an open exception', async () => {
      await exceptions.record(
        'bank-12',
        {
          matches: [],
          unmatchedInternal: [movement('5')],
          unmatchedExternal: [],
        },
        NOW,
      );
      const [exception] = await exceptions.open(10);
      const exceptionId = exception?.exceptionId ?? '';
      const owner = ids.next().toString();

      await expect(exceptions.assign(exceptionId, owner)).resolves.toBe(true);
      await expect(
        exceptions.resolve(
          exceptionId,
          owner,
          'Bank fee',
          later(DurationMs.Hour),
        ),
      ).resolves.toBe(true);
      await expect(exceptions.assign(exceptionId, owner)).resolves.toBe(false);
      await expect(exceptions.find(exceptionId)).resolves.toMatchObject({
        status: ExceptionStatus.Resolved,
        ownerId: owner,
        resolvedBy: owner,
        resolution: 'Bank fee',
        resolvedAt: later(DurationMs.Hour),
      });
      expect(ReconciliationExceptions.MAX_LIST).toBeGreaterThan(0);
    });
  },
);
