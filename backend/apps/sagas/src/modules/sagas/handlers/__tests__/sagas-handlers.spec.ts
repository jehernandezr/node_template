import { PlatformErrorCode, TenantSagaStatus } from '@contracts/platform';
import { SagaIntervention, SagasErrorCode, SagaType } from '@contracts/sagas';
import { TestActors } from '@platform/auth/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import { RecordingParticipants } from '../../../../__tests__/utils/index.ts';
import { SagaEngineKit } from '../../__tests__/utils/index.ts';
import { InterveneSagaUseCase } from '../../application/intervene-saga.use-case.ts';
import { ListUnsettledSagasUseCase } from '../../application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from '../../application/read-saga.use-case.ts';
import { SagaStatus } from '../../domain/saga.enum.ts';
import { SagasController } from '../sagas.controller.ts';
import { SagasInternalHandler } from '../sagas.internal.ts';

describe('sagas handlers', () => {
  const handlers = () => {
    const kit = new SagaEngineKit({
      invoker: new RecordingParticipants(),
      definitions: [],
    });
    const reader = new ReadSagaUseCase(kit.sagas);
    return {
      kit,
      record: (status: SagaStatus) =>
        kit.recordRequested(SagaType.DeleteAccount, status),
      controller: new SagasController(reader),
      internal: new SagasInternalHandler(
        reader,
        new ListUnsettledSagasUseCase(kit.store),
        new InterveneSagaUseCase(kit.sagas, kit.store),
      ),
    };
  };

  it('shows a saga to its requester', async () => {
    const { record, controller } = handlers();
    const { saga, tenantId, requester } = await record(SagaStatus.Completed);

    await expect(
      controller.get(
        { sagaId: saga.id },
        { ...TestActors.user(tenantId), userId: requester },
      ),
    ).resolves.toMatchObject({ status: TenantSagaStatus.Completed });
  });

  it('answers not found to anyone who did not request the saga', async () => {
    const { record, controller } = handlers();
    const { saga, tenantId } = await record(SagaStatus.Completed);

    await expect(
      controller.get({ sagaId: saga.id }, TestActors.user(tenantId)),
    ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
  });

  it('answers the saga by id to the service that started it, or null', async () => {
    const { kit, record, internal } = handlers();
    const sagaId = kit.instances.sagaId;

    const before = await internal.getSaga({ sagaId });
    await record(SagaStatus.Completed);
    const after = await internal.getSaga({ sagaId });

    expect(before.outcome).toEqual({
      kind: RpcOutcomeKind.Success,
      value: { saga: null },
    });
    expect(after.outcome).toMatchObject({ value: { saga: { sagaId } } });
  });

  it('lists the unsettled sagas of a tenant for the company console', async () => {
    const { record, internal } = handlers();
    const { tenantId } = await record(SagaStatus.Completed);

    const listed = await internal.listUnsettled({
      tenantId: tenantId,
    });

    expect(listed.outcome).toMatchObject({
      kind: RpcOutcomeKind.Success,
      value: { tenantId, sagas: [] },
    });
  });

  it.each([
    [SagaIntervention.Retry, TenantSagaStatus.Running],
    [SagaIntervention.Compensate, TenantSagaStatus.Compensated],
    [SagaIntervention.Resolve, TenantSagaStatus.Resolved],
  ])(
    'applies %s to a saga that waits for a person',
    async (intervention, status) => {
      const { record, internal } = handlers();
      const { saga, tenantId } = await record(SagaStatus.RequiresIntervention);

      const result = await internal.interveneSaga({
        tenantId: tenantId,
        sagaId: saga.id,
        intervention,
        reason: 'fixed by hand',
      });

      expect(result.outcome).toEqual({
        kind: RpcOutcomeKind.Success,
        value: { sagaId: saga.id, status },
      });
    },
  );

  it('answers not found for a saga of another tenant', async () => {
    const { kit, record, internal } = handlers();
    const { saga } = await record(SagaStatus.RequiresIntervention);

    await expect(
      internal.interveneSaga({
        tenantId: kit.ids.next().toString(),
        sagaId: saga.id,
        intervention: SagaIntervention.Resolve,
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: SagasErrorCode.SagaNotFound });
  });

  it('refuses to act on a saga that does not wait for a person', async () => {
    const { record, internal } = handlers();
    const { saga, tenantId } = await record(SagaStatus.Completed);

    await expect(
      internal.interveneSaga({
        tenantId: tenantId,
        sagaId: saga.id,
        intervention: SagaIntervention.Retry,
        reason: 'x',
      }),
    ).rejects.toMatchObject({ code: SagasErrorCode.SagaNotStopped });
  });
});
