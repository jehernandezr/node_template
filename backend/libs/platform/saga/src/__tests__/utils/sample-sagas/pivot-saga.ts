import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { SEND, STEP_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A compensable step before the pivot and a send that can no longer be undone. */
export class PivotSaga extends SagaDefinition<SampleState> {
  readonly type = 'pivot-saga';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow
      .step(STEP_A)
      .input(() => ({ name: 'a' }))
      .onSuccess((s, out) => {
        s.a = out.id;
      })
      .compensationInput((s) => ({ id: s.a }))
      .pivot()
      .step(SEND)
      .input(() => ({ name: 'post' }))
      .onSuccess((s, out) => {
        s.post = out.id;
      });
  }
}
