import { Saga } from '../../../application/saga.ts';
import { STEP_A } from './sample-rpcs.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose compensation needs the id the step returns, so it cannot be built at dispatch. */
export class OutputCompensationSaga extends Saga<SampleState> {
  readonly type = 'output-compensation';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => {
        if (s.a === undefined) {
          throw new Error('needs the created id');
        }
        return { id: s.a };
      },
    });
  }
}
