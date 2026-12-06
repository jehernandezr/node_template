import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { LOOSE_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose input throws when built. */
export class ThrowingInputSaga extends SagaDefinition<SampleState> {
  readonly type = 'input-throws';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow.step(LOOSE_A).input(() => {
      throw new Error('cannot build');
    });
  }
}
