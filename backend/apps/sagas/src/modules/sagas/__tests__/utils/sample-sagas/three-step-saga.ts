import { Saga } from '../../../application/saga.ts';
import { STEP_A, STEP_B, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Three steps that create resources and are undone in reverse order. */
export class ThreeStepSaga extends Saga<SampleState> {
  readonly type = 'three-step';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => ({ id: s.a }),
    });
    this.step(STEP_B, {
      input: () => ({ name: 'b' }),
      onSuccess: (s, out) => {
        s.b = out.id;
        s.bAt = out.at;
      },
      compensationInput: (s) => ({ id: s.b }),
    });
    this.step(STEP_C, {
      input: () => ({ name: 'c' }),
      onSuccess: (s, out) => {
        s.c = out.id;
      },
      compensationInput: (s) => ({ id: s.c }),
    });
  }
}
