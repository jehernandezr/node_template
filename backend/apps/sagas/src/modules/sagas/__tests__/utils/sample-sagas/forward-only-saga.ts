import { Saga } from '../../../application/saga.ts';
import { SEND, STEP_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step that can be undone followed by a forward-only send. */
export class ForwardOnlySaga extends Saga<SampleState> {
  readonly type = 'forward-only-saga';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => ({ id: s.a }),
    });
    this.step(SEND, {
      input: () => ({ name: 'post' }),
      onSuccess: (s, out) => {
        s.post = out.id;
      },
      forwardOnly: true,
    });
  }
}
