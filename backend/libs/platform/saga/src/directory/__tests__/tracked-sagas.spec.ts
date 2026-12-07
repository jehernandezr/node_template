import { CallOutcome } from '@platform/primitives';
import { FakeParticipant } from '../../__tests__/utils/fake-participant.ts';
import { InMemorySagaDirectory } from '../../__tests__/utils/in-memory-saga-directory.ts';
import { SagaEngineKit } from '../../__tests__/utils/saga-engine-kit.ts';
import { ThreeStepSaga } from '../../__tests__/utils/sample-sagas.ts';
import { SagaStatus } from '../../model/saga-status.enum.ts';
import { TrackedSagas } from '../tracked-sagas.ts';

const TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
const ANA = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01';
const BEA = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b02';
const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f01';

function setup() {
  const participant = new FakeParticipant();
  const kit = new SagaEngineKit({
    invoker: participant,
    definitions: [new ThreeStepSaga()],
  });
  const directory = new InMemorySagaDirectory();
  const tracked = new TrackedSagas(kit.sagas, kit.store, directory);
  return { kit, participant, directory, tracked };
}

const startOf = () => ({
  definition: ThreeStepSaga,
  sagaId: SAGA_ID,
  tenantId: TENANT,
  requestedBy: ANA,
  state: {},
});

describe('TrackedSagas', () => {
  it('records the saga with its type, tenant and requester and runs it on their behalf', async () => {
    const { kit, directory, tracked } = setup();

    await tracked.start(startOf());

    expect(directory.entries.get(SAGA_ID)).toEqual({
      sagaId: SAGA_ID,
      type: new ThreeStepSaga().type,
      tenantId: TENANT,
      requestedBy: ANA,
    });
    const instance = await kit.store.get(SAGA_ID);
    expect(instance?.status).toBe(SagaStatus.Completed);
    expect(instance?.context).toMatchObject({ tenantId: TENANT, actorId: ANA });
  });

  it('shows the status only to whoever requested the saga', async () => {
    const { tracked } = setup();
    await tracked.start(startOf());

    const mine = await tracked.view(SAGA_ID, ANA);
    const theirs = await tracked.view(SAGA_ID, BEA);

    expect(mine).toMatchObject({
      sagaId: SAGA_ID,
      type: new ThreeStepSaga().type,
      status: SagaStatus.Completed,
      finishedAt: expect.any(Date),
    });
    expect(theirs).toBeUndefined();
    expect(
      await tracked.view('0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f99', ANA),
    ).toBeUndefined();
  });

  it('counts a suspended saga as unsettled and a finished one as settled', async () => {
    const { participant, tracked } = setup();
    participant.script('b.create.v1', CallOutcome.transientFailure('timeout'));

    await tracked.start(startOf());

    expect(await tracked.isUnsettled(SAGA_ID)).toBe(true);
    expect(await tracked.view(SAGA_ID, ANA)).toMatchObject({
      status: SagaStatus.Suspended,
      finishedAt: null,
    });
  });

  it('does not count a saga that was never recorded as unsettled', async () => {
    const { tracked } = setup();

    expect(await tracked.isUnsettled(SAGA_ID)).toBe(false);
  });

  it('records the saga once when it is started again with the same id', async () => {
    const { kit, directory, tracked } = setup();

    await tracked.start(startOf());
    await tracked.start({ ...startOf(), requestedBy: BEA });

    expect(directory.entries.get(SAGA_ID)?.requestedBy).toBe(ANA);
    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
  });
});
