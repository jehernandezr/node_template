import { Saga } from '../../../application/saga.ts';
import { STEP_A, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Its compensation input builder throws: there is no reference to undo. */
export class CompensationInputSaga extends Saga<SampleState> {
  readonly type = 'comp-input-throws';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      compensationInput: () => {
        throw new Error('no reference');
      },
    });
    this.step(STEP_C, { input: () => ({ name: 'c' }) });
  }
}
