import {
  IdentityErrorCode,
  ReactivateTenantRpc,
  SuspendTenantRpc,
  TenantLifecycle,
  type SuspendTenantInput,
  type TenantRpcResult,
} from '@contracts/identity';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import type { RpcMeta } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import {
  InterveneSagaRpc,
  SagaIntervention,
  SagasErrorCode,
  type InterveneSagaRequest,
  type SagaInterventionResult,
} from '@contracts/sagas';
import { TenantSagaStatus } from '@contracts/platform';
import { InternalCompanyActions } from '../internal-company-actions.ts';

/** The sagas service: records each request and answers [code] as a business error, or the saga resolved. */
class RecordingSagas extends RpcHandler<typeof InterveneSagaRpc> {
  readonly received: { input: InterveneSagaRequest; actorId?: string }[] = [];

  constructor(private readonly code: SagasErrorCode | null = null) {
    super();
  }

  override async handle(
    input: InterveneSagaRequest,
    meta: RpcMeta,
  ): Promise<HandlerResult<SagaInterventionResult>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome:
        this.code === null
          ? RpcOutcome.success({
              sagaId: input.sagaId,
              status: TenantSagaStatus.Resolved,
            })
          : RpcOutcome.businessError(this.code),
    };
  }
}

const SAGA = '0193f1c2-0000-7000-8000-00000000bbbb';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';
const OPERATOR = '0193f1c2-0000-7000-8000-0000000000a1';

/** Identity that records what it received and answers with [status]. */
class RecordingStatusChange extends RpcHandler<typeof SuspendTenantRpc> {
  readonly received: { input: SuspendTenantInput; actorId?: string }[] = [];

  constructor(private readonly status: TenantLifecycle) {
    super();
  }

  override async handle(
    input: SuspendTenantInput,
    meta: RpcMeta,
  ): Promise<HandlerResult<TenantRpcResult>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome: RpcOutcome.success({
        tenantId: input.tenantId,
        status: this.status,
      }),
    };
  }
}

/** Identity without the tenant. */
class MissingTenant extends RpcHandler<typeof SuspendTenantRpc> {
  override async handle(): Promise<HandlerResult<never>> {
    return {
      outcome: RpcOutcome.businessError(IdentityErrorCode.TenantNotFound),
    };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [SuspendTenantRpc, ReactivateTenantRpc, InterveneSagaRpc],
  });
  return { api, actions: new InternalCompanyActions(api.client, ids) };
};

const ACTION = { tenantId: TENANT, operatorId: OPERATOR, reason: 'Unpaid' };

describe('InternalCompanyActions', () => {
  it('suspends through identity with the reason and the operator as actor', async () => {
    const { api, actions } = setup();
    const identity = new RecordingStatusChange(TenantLifecycle.Suspended);
    api.router.register(SuspendTenantRpc, identity);

    const status = await actions.suspend(ACTION);

    expect(status).toEqual({ tenantId: TENANT, status: 'suspended' });
    expect(identity.received).toEqual([
      { input: { tenantId: TENANT, reason: 'Unpaid' }, actorId: OPERATOR },
    ]);
  });

  it('reactivates through identity with the reason', async () => {
    const { api, actions } = setup();
    const identity = new RecordingStatusChange(TenantLifecycle.Active);
    api.router.register(ReactivateTenantRpc, identity);

    const status = await actions.reactivate(ACTION);

    expect(status.status).toBe('active');
    expect(identity.received[0]?.input.reason).toBe('Unpaid');
  });

  it('answers not found for a company identity does not have', async () => {
    const { api, actions } = setup();
    api.router.register(SuspendTenantRpc, new MissingTenant());

    await expect(actions.suspend(ACTION)).rejects.toMatchObject({
      code: 'PLATFORM.RESOURCE.NOT_FOUND',
    });
  });

  it('acts on a saga through the sagas service with the operator as actor', async () => {
    const { api, actions } = setup();
    const sagas = new RecordingSagas();
    api.router.register(InterveneSagaRpc, sagas);

    const result = await actions.interveneSaga({
      ...ACTION,
      sagaId: SAGA,
      intervention: SagaIntervention.Retry,
    });

    expect(result).toEqual({ sagaId: SAGA, status: 'resolved' });
    expect(sagas.received).toEqual([
      {
        input: {
          tenantId: TENANT,
          sagaId: SAGA,
          intervention: SagaIntervention.Retry,
          reason: 'Unpaid',
        },
        actorId: OPERATOR,
      },
    ]);
  });

  it.each([
    [SagasErrorCode.SagaNotFound, 'PLATFORM.RESOURCE.NOT_FOUND'],
    [SagasErrorCode.SagaNotStopped, 'PLATFORM.CONFLICT.VERSION_MISMATCH'],
  ])('answers %s as %s', async (code, expected) => {
    const { api, actions } = setup();
    api.router.register(InterveneSagaRpc, new RecordingSagas(code));

    await expect(
      actions.interveneSaga({
        ...ACTION,
        sagaId: SAGA,
        intervention: SagaIntervention.Resolve,
      }),
    ).rejects.toMatchObject({ code: expected });
  });

  it('fails as unavailable when identity does not answer', async () => {
    const { actions } = setup();

    await expect(actions.reactivate(ACTION)).rejects.toMatchObject({
      code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
    });
  });
});
