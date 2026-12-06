import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { STEP_A, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Its compensation input builder throws: there is no reference to undo. */
export class CompensationInputSaga extends SagaDefinition<SampleState> {
  readonly type = 'comp-input-throws';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow
      .step(STEP_A)
      .input(() => ({ name: 'a' }))
      .compensationInput(() => {
        throw new Error('no reference');
      })
      .step(STEP_C)
      .input(() => ({ name: 'c' }));
  }
}
