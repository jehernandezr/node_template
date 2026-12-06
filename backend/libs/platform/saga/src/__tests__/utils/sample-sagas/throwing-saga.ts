import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { STEP_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Its state rule throws after a successful call. */
export class ThrowingSaga extends SagaDefinition<SampleState> {
  readonly type = 'throwing';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow
      .step(STEP_A)
      .input(() => ({ name: 'a' }))
      .onSuccess(() => {
        throw new Error('state rule failed');
      })
      .compensationInput((s) => ({ id: s.a }));
  }
}
