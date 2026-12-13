import { PlatformErrorCode, TenantSagaStatus } from '@contracts/platform';
import { TestActors } from '@platform/auth/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import { SagaIntervention, SagasErrorCode } from '@contracts/sagas';
import { SagaStatus } from '../../domain/saga.enum.ts';
import { SagasHarness } from '../../__tests__/utils/index.ts';
import { SagasController } from '../sagas.controller.ts';
import { SagasInternalHandler } from '../sagas.internal.ts';

const { USER, SAGA_ID } = SagasHarness;
const handlers = () => {
  const harness = new SagasHarness();
  return {
    harness,
    controller: new SagasController(harness.reader),
    internal: new SagasInternalHandler(
      harness.reader,
      harness.unsettled,
      harness.intervention,
    ),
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

  it.each([
    [SagaIntervention.Retry, TenantSagaStatus.Running],
    [SagaIntervention.Compensate, TenantSagaStatus.Compensated],
    [SagaIntervention.Resolve, TenantSagaStatus.Resolved],
  ])(
    'applies %s to a saga that waits for a person',
    async (intervention, status) => {
      const { harness, internal } = handlers();
      await harness.record(SagaStatus.RequiresIntervention);

      const result = await internal.interveneSaga({
        tenantId: USER.homeTenantId,
        sagaId: SAGA_ID,
        intervention,
        reason: 'fixed by hand',
      });

      expect(result.outcome).toEqual({
        kind: RpcOutcomeKind.Success,
        value: { sagaId: SAGA_ID, status },
      });
    },
  );

  it('answers not found for a saga of another tenant', async () => {
    const { harness, internal } = handlers();
    await harness.record(SagaStatus.RequiresIntervention);

    await expect(
      internal.interveneSaga({
        tenantId: SAGA_ID,
        sagaId: SAGA_ID,
        intervention: SagaIntervention.Resolve,
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: SagasErrorCode.SagaNotFound });
  });

  it('refuses to act on a saga that does not wait for a person', async () => {
    const { harness, internal } = handlers();
    await harness.record(SagaStatus.Completed);

    await expect(
      internal.interveneSaga({
        tenantId: USER.homeTenantId,
        sagaId: SAGA_ID,
        intervention: SagaIntervention.Retry,
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: SagasErrorCode.SagaNotStopped });
  });
});
