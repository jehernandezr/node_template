import { Saga } from '../../../application/saga.ts';
import { STEP_A, STEP_B, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/**
 * Saga whose inputs are built with counted, non-repeatable code: if the
 * engine rebuilt an input instead of reusing the stored one, the
 * counter would reveal it.
 */
export class VolatileSaga extends Saga<SampleState> {
  readonly type = 'volatile';
  readonly counts = { inputs: 0, compensations: 0 };

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => ({ id: s.a }),
    });
    this.step(STEP_B, {
      input: () => {
        this.counts.inputs += 1;
        return { name: 'b', seq: this.counts.inputs };
      },
      onSuccess: (s, out) => {
        s.b = out.id;
      },
      compensationInput: (s) => {
        this.counts.compensations += 1;
        return { id: s.b, seq: this.counts.compensations };
      },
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
