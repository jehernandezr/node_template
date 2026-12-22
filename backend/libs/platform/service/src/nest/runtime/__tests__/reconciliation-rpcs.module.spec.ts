import type { FactoryProvider } from '@nestjs/common';
import {
  ReconciliationExceptionState,
  ReconciliationSide,
  defineReconciliationRpcs,
  defineServiceContract,
  type ReconciliationExceptionChange,
  type ReconciliationExceptionList,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { Decimal } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import { InMemoryReconciliationExceptions } from '@platform/reconciliation';
import { ReconciliationRpcsModule } from '../reconciliation-rpcs.module.ts';

const START = new FixedClock().now();

interface ReconciliationRpcsHandler {
  list(): Promise<HandlerResult<ReconciliationExceptionList>>;
  assign(input: {
    exceptionId: string;
    ownerId: string;
  }): Promise<HandlerResult<ReconciliationExceptionChange>>;
  resolve(input: {
    exceptionId: string;
    resolvedBy: string;
    resolution: string;
  }): Promise<HandlerResult<ReconciliationExceptionChange>>;
}

const contractWith = (reconciliation: boolean) =>
  defineServiceContract({
    service: 'probe',
    description: 'Test service.',
    rpcs: reconciliation ? { ...defineReconciliationRpcs('probe') } : {},
  });

const valueOf = <T>(result: HandlerResult<T>): T => {
  if (result.outcome.kind !== RpcOutcomeKind.Success) {
    throw new Error(`unexpected outcome ${result.outcome.kind}`);
  }
  return result.outcome.value;
};

describe('ReconciliationRpcsModule', () => {
  const setup = async () => {
    const clock = new FixedClock(START);
    const exceptions = new InMemoryReconciliationExceptions(
      new SequentialIdGenerator(),
    );
    await exceptions.record(
      'bank-12',
      {
        matches: [],
        unmatchedInternal: [],
        unmatchedExternal: [
          {
            movementId: 'line-7',
            amount: Decimal.parse('-1250.50'),
            currency: 'COP',
            date: START,
            reference: 'TRX-7',
            counterparty: null,
          },
        ],
      },
      START,
    );
    const [provider] = (ReconciliationRpcsModule.forContract(contractWith(true))
      .providers ?? []) as FactoryProvider[];
    const handler = provider.useFactory(
      exceptions,
      clock,
    ) as ReconciliationRpcsHandler;
    const [exception] = valueOf(await handler.list()).exceptions;
    return { handler, exceptions, exceptionId: exception?.exceptionId ?? '' };
  };

  it('registers nothing for a contract without the reconciliation calls', () => {
    expect(
      ReconciliationRpcsModule.forContract(contractWith(false)).providers,
    ).toBeUndefined();
  });

  it('lists the open exceptions with their movement', async () => {
    const { handler, exceptionId } = await setup();

    expect(valueOf(await handler.list()).exceptions).toEqual([
      {
        exceptionId,
        run: 'bank-12',
        side: ReconciliationSide.External,
        movementId: 'line-7',
        amount: '-1250.50',
        currency: 'COP',
        movementDate: START.toISOString(),
        reference: 'TRX-7',
        counterparty: null,
        state: ReconciliationExceptionState.Open,
        ownerId: null,
        resolution: null,
        resolvedBy: null,
        createdAt: START.toISOString(),
        resolvedAt: null,
      },
    ]);
  });

  it('assigns an exception and resolves it at the clock time', async () => {
    const { handler, exceptions, exceptionId } = await setup();

    expect(
      valueOf(await handler.assign({ exceptionId, ownerId: 'ana' })),
    ).toEqual({ exceptionId, changed: true });
    expect(
      valueOf(
        await handler.resolve({
          exceptionId,
          resolvedBy: 'ana',
          resolution: 'Bank fee booked by hand.',
        }),
      ),
    ).toEqual({ exceptionId, changed: true });

    expect(await exceptions.find(exceptionId)).toMatchObject({
      ownerId: 'ana',
      resolvedBy: 'ana',
      resolution: 'Bank fee booked by hand.',
      resolvedAt: START,
    });
    expect(valueOf(await handler.list()).exceptions).toEqual([]);
  });

  it('reports no change for an exception that is not open', async () => {
    const { handler } = await setup();

    expect(
      valueOf(await handler.assign({ exceptionId: 'missing', ownerId: 'ana' })),
    ).toEqual({ exceptionId: 'missing', changed: false });
  });
});
