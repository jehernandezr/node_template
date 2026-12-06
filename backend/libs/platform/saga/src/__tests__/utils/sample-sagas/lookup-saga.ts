import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { LOOKUP, STEP_A, STEP_C } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A read-only step between two writes: when undoing, it is skipped. */
export class LookupSaga extends SagaDefinition<SampleState> {
  readonly type = 'with-lookup';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow
      .step(STEP_A)
      .input(() => ({ name: 'a' }))
      .onSuccess((s, out) => {
        s.a = out.id;
      })
      .compensationInput((s) => ({ id: s.a }))
      .step(LOOKUP)
      .input(() => ({}))
      .step(STEP_C)
      .input(() => ({ name: 'c' }));
  }
}
