import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { STEP_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** Its state rule leaves a date in the state: it does not survive JSON. */
export class DateStateSaga extends SagaDefinition<SampleState> {
  readonly type = 'date-state';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow
      .step(STEP_A)
      .input(() => ({ name: 'a' }))
      .onSuccess((s) => {
        Object.assign(s, { when: new Date(0) });
      });
  }
}
