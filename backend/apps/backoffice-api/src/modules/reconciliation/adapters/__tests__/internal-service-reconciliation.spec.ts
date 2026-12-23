import { BillingReconciliationRpcs } from '@contracts/billing';
import {
  PlatformErrorCode,
  type ReconciliationExceptionAssignment,
  type ReconciliationExceptionChange,
  type ReconciliationExceptionList,
  type ReconciliationExceptionResolution,
} from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalServiceReconciliation } from '../internal-service-reconciliation.ts';

/** A service without open exceptions. */
class NoExceptions extends RpcHandler<
  typeof BillingReconciliationRpcs.reconciliationExceptionsList
> {
  override async handle(): Promise<HandlerResult<ReconciliationExceptionList>> {
    return { outcome: RpcOutcome.success({ exceptions: [] }) };
  }
}

/** A service that applies every assignment it is asked for. */
class Assigns extends RpcHandler<
  typeof BillingReconciliationRpcs.reconciliationExceptionAssign
> {
  readonly asked: ReconciliationExceptionAssignment[] = [];

  override async handle(
    input: ReconciliationExceptionAssignment,
  ): Promise<HandlerResult<ReconciliationExceptionChange>> {
    this.asked.push(input);
    return {
      outcome: RpcOutcome.success({
        exceptionId: input.exceptionId,
        changed: true,
      }),
    };
  }
}

/** A service whose exceptions are already resolved. */
class AlreadyResolved extends RpcHandler<
  typeof BillingReconciliationRpcs.reconciliationExceptionResolve
> {
  readonly asked: ReconciliationExceptionResolution[] = [];

  override async handle(
    input: ReconciliationExceptionResolution,
  ): Promise<HandlerResult<ReconciliationExceptionChange>> {
    this.asked.push(input);
    return {
      outcome: RpcOutcome.success({
        exceptionId: input.exceptionId,
        changed: false,
      }),
    };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: Object.values(BillingReconciliationRpcs),
  });
  return {
    api,
    reconciliation: new InternalServiceReconciliation(api.client, ids),
  };
};

describe('InternalServiceReconciliation', () => {
  it('lists every service that reconciles and marks the ones that do not answer', async () => {
    const { api, reconciliation } = setup();

    await expect(reconciliation.exceptions()).resolves.toEqual([
      { service: 'billing', available: false, exceptions: [] },
    ]);
    api.router.register(
      BillingReconciliationRpcs.reconciliationExceptionsList,
      new NoExceptions(),
    );
    await expect(reconciliation.exceptions()).resolves.toEqual([
      { service: 'billing', available: true, exceptions: [] },
    ]);
  });

  it('asks the service to assign an exception and to resolve it in the name of the operator', async () => {
    const { api, reconciliation } = setup();
    const assigns = new Assigns();
    const resolves = new AlreadyResolved();
    api.router.register(
      BillingReconciliationRpcs.reconciliationExceptionAssign,
      assigns,
    );
    api.router.register(
      BillingReconciliationRpcs.reconciliationExceptionResolve,
      resolves,
    );

    await expect(
      reconciliation.assign('billing', 'exc-1', 'ana'),
    ).resolves.toEqual({ exceptionId: 'exc-1', changed: true });
    await expect(
      reconciliation.resolve('billing', 'exc-1', 'operator-1', 'Bank fee.'),
    ).resolves.toEqual({ exceptionId: 'exc-1', changed: false });
    expect(assigns.asked).toEqual([{ exceptionId: 'exc-1', ownerId: 'ana' }]);
    expect(resolves.asked).toEqual([
      {
        exceptionId: 'exc-1',
        resolvedBy: 'operator-1',
        resolution: 'Bank fee.',
      },
    ]);
  });

  it('rejects a service that does not reconcile', async () => {
    const { reconciliation } = setup();

    await expect(
      reconciliation.assign('files', 'exc-1', 'ana'),
    ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
  });

  it('fails when the service does not answer', async () => {
    const { reconciliation } = setup();

    await expect(
      reconciliation.resolve('billing', 'exc-1', 'operator-1', 'Bank fee.'),
    ).rejects.toThrow();
  });
});
