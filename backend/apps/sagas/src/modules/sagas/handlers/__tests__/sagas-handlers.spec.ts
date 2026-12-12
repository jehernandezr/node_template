import { PlatformErrorCode, TenantSagaStatus } from '@contracts/platform';
import { TestActors } from '@platform/auth/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import { SagasHarness } from '../../__tests__/utils/index.ts';
import { SagasController } from '../sagas.controller.ts';
import { SagasInternalHandler } from '../sagas.internal.ts';

const { USER, SAGA_ID } = SagasHarness;
const handlers = () => {
  const harness = new SagasHarness();
  return {
    harness,
    controller: new SagasController(harness.reader),
    internal: new SagasInternalHandler(harness.reader, harness.unsettled),
  };
};

describe('sagas handlers', () => {
  it('shows a saga to its requester', async () => {
    const { harness, controller } = handlers();

    await harness.record();

    await expect(
      controller.get(
        { sagaId: SAGA_ID },
        { ...TestActors.user(USER.homeTenantId), userId: USER.userId },
      ),
    ).resolves.toMatchObject({ status: TenantSagaStatus.Completed });
  });

  it('answers not found to anyone who did not request the saga', async () => {
    const { harness, controller } = handlers();
    await harness.record();

    await expect(
      controller.get({ sagaId: SAGA_ID }, TestActors.user(USER.homeTenantId)),
    ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
  });

  it('answers the saga by id to the service that started it, or null', async () => {
    const { harness, internal } = handlers();

    const before = await internal.getSaga({ sagaId: SAGA_ID });
    await harness.record();
    const after = await internal.getSaga({ sagaId: SAGA_ID });

    expect(before.outcome).toEqual({
      kind: RpcOutcomeKind.Success,
      value: { saga: null },
    });
    expect(after.outcome).toMatchObject({
      value: { saga: { sagaId: SAGA_ID } },
    });
  });

  it('lists the unsettled sagas of a tenant for the company console', async () => {
    const { harness, internal } = handlers();
    await harness.record();

    const listed = await internal.listUnsettled({
      tenantId: USER.homeTenantId,
    });

    expect(listed.outcome).toMatchObject({
      kind: RpcOutcomeKind.Success,
      value: { tenantId: USER.homeTenantId, sagas: [] },
    });
  });
});
