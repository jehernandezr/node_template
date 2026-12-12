import { PlatformErrorCode, TenantSagaStatus } from '@contracts/platform';
import { SagaType } from '@contracts/sagas';
import { TestActors } from '@platform/auth/test-utils';
import { CallOutcomeKind } from '@platform/primitives';
import { SagasHarness } from '../../__tests__/utils/index.ts';
import { SagasConsumer } from '../sagas.consumer.ts';
import { SagasController } from '../sagas.controller.ts';
import { SagasInternalHandler } from '../sagas.internal.ts';

const { USER, SAGA_ID } = SagasHarness;
const START = {
  sagaId: SAGA_ID,
  tenantId: USER.homeTenantId,
  requestedBy: USER.userId,
  saga: { type: SagaType.DeleteAccount, state: { user: USER } },
} as const;

const handlers = () => {
  const harness = new SagasHarness();
  return {
    consumer: new SagasConsumer(harness.starter),
    controller: new SagasController(harness.reader),
    internal: new SagasInternalHandler(harness.reader, harness.unsettled),
  };
};

describe('sagas handlers', () => {
  it('starts the saga a command asks for and shows it to its requester', async () => {
    const { consumer, controller } = handlers();

    await consumer.onStart(START);

    await expect(
      controller.get(
        { sagaId: SAGA_ID },
        { ...TestActors.user(USER.homeTenantId), userId: USER.userId },
      ),
    ).resolves.toMatchObject({ status: TenantSagaStatus.Completed });
  });

  it('answers not found to anyone who did not request the saga', async () => {
    const { consumer, controller } = handlers();
    await consumer.onStart(START);

    await expect(
      controller.get({ sagaId: SAGA_ID }, TestActors.user(USER.homeTenantId)),
    ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
  });

  it('answers the saga by id to the service that started it, or null', async () => {
    const { consumer, internal } = handlers();

    const before = await internal.getSaga({ sagaId: SAGA_ID });
    await consumer.onStart(START);
    const after = await internal.getSaga({ sagaId: SAGA_ID });

    expect(before.outcome).toEqual({
      kind: CallOutcomeKind.Success,
      value: { saga: null },
    });
    expect(after.outcome).toMatchObject({
      value: { saga: { sagaId: SAGA_ID } },
    });
  });

  it('lists the unsettled sagas of a tenant for the company console', async () => {
    const { consumer, internal } = handlers();
    await consumer.onStart(START);

    const listed = await internal.listUnsettled({
      tenantId: USER.homeTenantId,
    });

    expect(listed.outcome).toMatchObject({
      kind: CallOutcomeKind.Success,
      value: { tenantId: USER.homeTenantId, sagas: [] },
    });
  });
});
