import { Decimal, DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ExceptionStatus } from '../exception-status.enum.ts';
import { InMemoryReconciliationExceptions } from '../in-memory-reconciliation-exceptions.ts';
import { MovementSide } from '../movement-side.enum.ts';
import type { Movement } from '../movement.ts';
import { ReconciliationExceptions } from '../reconciliation-exceptions.ts';

const ids = new SequentialIdGenerator();
const NOW = new FixedClock().now();
const later = (ms: number) => new Date(NOW.getTime() + ms);

const movement = (amount: string): Movement => ({
  movementId: ids.next().toString(),
  amount: Decimal.parse(amount),
  currency: 'COP',
  date: NOW,
  reference: null,
  counterparty: null,
});

describe('InMemoryReconciliationExceptions', () => {
  const setup = () =>
    new InMemoryReconciliationExceptions(new SequentialIdGenerator());

  it('opens one exception per unmatched movement and none again when the run is recorded twice', async () => {
    const exceptions = setup();
    const payment = movement('100');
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
    ).resolves.toEqual({
      opened: 0,
      closed: 0,
    });

    const open = await exceptions.open(10);
    expect(
      open.map((exception) => [exception.side, exception.movement]),
    ).toEqual([
      [MovementSide.Internal, payment],
      [MovementSide.External, deposit],
    ]);
    expect(
      open.every((exception) => exception.status === ExceptionStatus.Open),
    ).toBe(true);
  });

  it('closes the exceptions of the movements a later run of the same name matched', async () => {
    const exceptions = setup();
    const payment = movement('100');
    await exceptions.record(
      'bank-12',
      { matches: [], unmatchedInternal: [payment], unmatchedExternal: [] },
      NOW,
    );
    const [exception] = await exceptions.open(10);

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
    await expect(
      exceptions.find(exception?.exceptionId ?? ''),
    ).resolves.toMatchObject({
      status: ExceptionStatus.Resolved,
      resolution: ReconciliationExceptions.MATCHED_LATER,
      resolvedBy: null,
      resolvedAt: later(DurationMs.Day),
    });
  });

  it('assigns and resolves only an open exception', async () => {
    const exceptions = setup();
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
    await expect(
      exceptions.resolve(exceptionId, owner, 'Again', later(DurationMs.Hour)),
    ).resolves.toBe(false);
    await expect(exceptions.find(exceptionId)).resolves.toMatchObject({
      ownerId: owner,
      resolvedBy: owner,
      resolution: 'Bank fee',
    });
    await expect(exceptions.open(10)).resolves.toEqual([]);
  });
});
