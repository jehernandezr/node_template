import { SagaDefinition } from '../../definition/saga-definition.ts';
import { SagaErrorCode } from '../../errors/saga-error-code.enum.ts';
import { SagaError } from '../../errors/saga-error.ts';
import { FakeParticipant } from '../../__tests__/utils/fake-participant.ts';
import { SagaEngineKit } from '../../__tests__/utils/saga-engine-kit.ts';
import { ThreeStepSaga } from '../../__tests__/utils/sample-sagas.ts';
import { SagaStatus } from '../../model/saga-status.enum.ts';

class NotRegisteredSaga extends SagaDefinition<object> {
  readonly type = 'not-registered';

  protected override define(): void {}
}

describe('Sagas', () => {
  it('starts the saga of the registered class', async () => {
    const kit = new SagaEngineKit({
      invoker: new FakeParticipant(),
      definitions: [new ThreeStepSaga()],
    });

    const result = await kit.sagas.start(ThreeStepSaga, {});

    expect(result.status).toBe(SagaStatus.Completed);
  });

  it('rejects an unregistered class with UnknownDefinition', () => {
    const kit = new SagaEngineKit({
      invoker: new FakeParticipant(),
      definitions: [new ThreeStepSaga()],
    });

    let error: unknown;
    try {
      void kit.sagas.start(NotRegisteredSaga, {});
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(SagaError);
    expect((error as SagaError).code).toBe(SagaErrorCode.UnknownDefinition);
  });
});
