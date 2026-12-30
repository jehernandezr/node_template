import {
  IdentityErrorCode,
  ListTenantMoveTargetsRpc,
  ReactivateTenantRpc,
  RevocationReason,
  RevokeUserSessionsRpc,
  StartTenantMoveRpc,
  DeleteTenantRpc,
  SuspendTenantRpc,
  TenantLifecycle,
  type RevokedSessions,
  type RevokeUserSessionsInput,
  type StartTenantMoveInput,
  type DeleteTenantInput,
  type TenantDeletionLaunch,
  type SuspendTenantInput,
  type TenantMoveLaunch,
  type TenantMoveTargetList,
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

const testIds = new SequentialIdGenerator();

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

const SAGA = testIds.next().toString();
const MOVE = testIds.next().toString();

/** Identity's move launcher: records each request and answers [code] as a business error, or the started move. */
class RecordingMoves extends RpcHandler<typeof StartTenantMoveRpc> {
  readonly received: { input: StartTenantMoveInput; actorId?: string }[] = [];

  constructor(private readonly code: IdentityErrorCode | null = null) {
    super();
  }

  override async handle(
    input: StartTenantMoveInput,
    meta: RpcMeta,
  ): Promise<HandlerResult<TenantMoveLaunch>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome:
        this.code === null
          ? RpcOutcome.success({ moveId: MOVE, sagaId: SAGA })
          : RpcOutcome.businessError(this.code),
    };
  }
}

/** Identity's tenant deletion: records each request and answers [code] as a business error, or the started saga. */
class RecordingDeletions extends RpcHandler<typeof DeleteTenantRpc> {
  readonly received: { input: DeleteTenantInput; actorId?: string }[] = [];

  constructor(private readonly code: IdentityErrorCode | null = null) {
    super();
  }

  override async handle(
    input: DeleteTenantInput,
    meta: RpcMeta,
  ): Promise<HandlerResult<TenantDeletionLaunch>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome:
        this.code === null
          ? RpcOutcome.success({ erasureId: MOVE, sagaId: SAGA })
          : RpcOutcome.businessError(this.code),
    };
  }
}

/** Identity's move targets: one group in another region. */
class FixedMoveTargets extends RpcHandler<typeof ListTenantMoveTargetsRpc> {
  override async handle(): Promise<HandlerResult<TenantMoveTargetList>> {
    return {
      outcome: RpcOutcome.success({
        targets: [{ group: 'sa-group-1', region: 'sa-east-1' }],
      }),
    };
  }
}

const TENANT = testIds.next().toString();
const OPERATOR = testIds.next().toString();
const MEMBER = testIds.next().toString();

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

/** Identity's session revocation: records each request and closes two sessions, or misses the user. */
class RecordingRevocations extends RpcHandler<typeof RevokeUserSessionsRpc> {
  readonly received: { input: RevokeUserSessionsInput; actorId?: string }[] =
    [];

  constructor(private readonly known = true) {
    super();
  }

  override async handle(
    input: RevokeUserSessionsInput,
    meta: RpcMeta,
  ): Promise<HandlerResult<RevokedSessions>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome: this.known
        ? RpcOutcome.success({ revoked: 2 })
        : RpcOutcome.businessError(IdentityErrorCode.UserNotFound),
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
    calls: [
      SuspendTenantRpc,
      ReactivateTenantRpc,
      InterveneSagaRpc,
      StartTenantMoveRpc,
      DeleteTenantRpc,
      ListTenantMoveTargetsRpc,
      RevokeUserSessionsRpc,
    ],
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

  it('revokes the sessions of a member as compromised, with the operator as actor', async () => {
    const { api, actions } = setup();
    const identity = new RecordingRevocations();
    api.router.register(RevokeUserSessionsRpc, identity);
    const member = { tenantId: TENANT, userId: MEMBER, operatorId: OPERATOR };

    await expect(actions.revokeSessions(member)).resolves.toEqual({
      revoked: 2,
    });
    expect(identity.received).toEqual([
      {
        input: { userId: MEMBER, reason: RevocationReason.Compromised },
        actorId: OPERATOR,
      },
    ]);
  });

  it('answers not found for a member identity does not have', async () => {
    const { api, actions } = setup();
    api.router.register(RevokeUserSessionsRpc, new RecordingRevocations(false));

    await expect(
      actions.revokeSessions({
        tenantId: TENANT,
        userId: MEMBER,
        operatorId: OPERATOR,
      }),
    ).rejects.toMatchObject({ code: 'PLATFORM.RESOURCE.NOT_FOUND' });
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

  it('moves a company through identity with the operator as who asked and as actor', async () => {
    const { api, actions } = setup();
    const identity = new RecordingMoves();
    api.router.register(StartTenantMoveRpc, identity);

    const launch = await actions.move({ ...ACTION, targetGroup: 'sa-group-1' });

    expect(launch).toEqual({ moveId: MOVE, sagaId: SAGA });
    expect(identity.received).toEqual([
      {
        input: {
          tenantId: TENANT,
          targetGroup: 'sa-group-1',
          requestedBy: OPERATOR,
          reason: 'Unpaid',
        },
        actorId: OPERATOR,
      },
    ]);
  });

  it.each([
    [IdentityErrorCode.TenantNotFound, 'PLATFORM.RESOURCE.NOT_FOUND'],
    [
      IdentityErrorCode.TenantMoveUnknownTarget,
      'PLATFORM.VALIDATION.INVALID_INPUT',
    ],
    [
      IdentityErrorCode.TenantMoveNotMovable,
      'PLATFORM.CONFLICT.VERSION_MISMATCH',
    ],
    [
      IdentityErrorCode.TenantMoveInProgress,
      'PLATFORM.CONFLICT.VERSION_MISMATCH',
    ],
  ])('answers a move refused with %s as %s', async (code, expected) => {
    const { api, actions } = setup();
    api.router.register(StartTenantMoveRpc, new RecordingMoves(code));

    await expect(
      actions.move({ ...ACTION, targetGroup: 'sa-group-1' }),
    ).rejects.toMatchObject({ code: expected });
  });

  it('closes a company through identity with the operator as who asked and as actor', async () => {
    const { api, actions } = setup();
    const identity = new RecordingDeletions();
    api.router.register(DeleteTenantRpc, identity);

    await expect(actions.delete(ACTION)).resolves.toEqual({
      erasureId: MOVE,
      sagaId: SAGA,
    });
    expect(identity.received).toEqual([
      {
        input: { tenantId: TENANT, requestedBy: OPERATOR, reason: 'Unpaid' },
        actorId: OPERATOR,
      },
    ]);
  });

  it.each([
    [IdentityErrorCode.TenantNotFound, 'PLATFORM.RESOURCE.NOT_FOUND'],
    [IdentityErrorCode.TenantNotClosable, 'PLATFORM.CONFLICT.VERSION_MISMATCH'],
    [
      IdentityErrorCode.TenantMembersShared,
      'PLATFORM.CONFLICT.VERSION_MISMATCH',
    ],
  ])('answers a closing refused with %s as %s', async (code, expected) => {
    const { api, actions } = setup();
    api.router.register(DeleteTenantRpc, new RecordingDeletions(code));

    await expect(actions.delete(ACTION)).rejects.toMatchObject({
      code: expected,
    });
  });

  it('lists the move targets of a company from identity', async () => {
    const { api, actions } = setup();
    api.router.register(ListTenantMoveTargetsRpc, new FixedMoveTargets());

    await expect(actions.moveTargets(TENANT)).resolves.toEqual({
      targets: [{ group: 'sa-group-1', region: 'sa-east-1' }],
    });
  });

  it('fails as unavailable when identity does not answer', async () => {
    const { actions } = setup();

    await expect(actions.reactivate(ACTION)).rejects.toMatchObject({
      code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
    });
  });
});
