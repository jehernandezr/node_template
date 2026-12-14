import { TenantSagaStatus } from '@contracts/platform';
import { SagaType } from '@contracts/sagas';
import { RecordingParticipants } from '../../../../__tests__/utils/index.ts';
import { SagaEngineKit } from '../../__tests__/utils/index.ts';
import { SagaStatus } from '../../domain/saga.enum.ts';
import { ReadSagaUseCase } from '../read-saga.use-case.ts';

describe('ReadSagaUseCase', () => {
  const setup = () => {
    const kit = new SagaEngineKit({
      invoker: new RecordingParticipants(),
      definitions: [],
    });
    return { kit, reader: new ReadSagaUseCase(kit.sagas) };
  };
  const recorded = async () => {
    const { kit, reader } = setup();
    const { saga, requester } = await kit.recordRequested(
      SagaType.DeleteAccount,
      SagaStatus.Completed,
    );
    return { kit, reader, saga, requester };
  };

  it('shows a saga to whoever requested it', async () => {
    const { kit, reader, saga, requester } = await recorded();

    await expect(reader.forRequester(saga.id, requester)).resolves.toEqual({
      sagaId: saga.id,
      type: SagaType.DeleteAccount,
      status: TenantSagaStatus.Completed,
      startedAt: kit.clock.now().toISOString(),
      finishedAt: kit.clock.now().toISOString(),
    });
  });

  it('hides a saga from anyone else', async () => {
    const { kit, reader, saga } = await recorded();

    await expect(
      reader.forRequester(saga.id, kit.ids.next().toString()),
    ).resolves.toBeNull();
  });

  it('finds a saga by its id for the service that started it', async () => {
    const { reader, saga } = await recorded();

    await expect(reader.byId(saga.id)).resolves.toMatchObject({
      sagaId: saga.id,
      status: TenantSagaStatus.Completed,
    });
  });

  it('answers nothing for a saga that does not exist', async () => {
    const { kit, reader } = setup();

    await expect(reader.byId(kit.ids.next().toString())).resolves.toBeNull();
  });
});
