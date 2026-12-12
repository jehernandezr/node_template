import { Saga } from '../../../application/saga.ts';
import { STEP_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Its state rule throws after a successful call. */
export class ThrowingSaga extends Saga<SampleState> {
  readonly type = 'throwing';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: () => {
        throw new Error('state rule failed');
      },
      compensationInput: (s) => ({ id: s.a }),
    });
  }
}
