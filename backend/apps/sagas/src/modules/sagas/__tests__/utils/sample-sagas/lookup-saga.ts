import { Saga } from '../../../application/saga.ts';
import { LOOKUP, STEP_A, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A read-only step between two writes: when undoing, it is skipped. */
export class LookupSaga extends Saga<SampleState> {
  readonly type = 'with-lookup';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => ({ id: s.a }),
    });
    this.step(LOOKUP, { input: () => ({}) });
    this.step(STEP_C, { input: () => ({ name: 'c' }) });
  }
}
