import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { LOOSE_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose input cannot be stored: a bigint, which JSON does not have. */
export class BigIntInputSaga extends SagaDefinition<SampleState> {
  readonly type = 'input-bigint';

  protected override define(flow: SagaFlow<SampleState>): void {
    flow.step(LOOSE_A).input(() => ({ big: BigInt(1) }));
  }
}
