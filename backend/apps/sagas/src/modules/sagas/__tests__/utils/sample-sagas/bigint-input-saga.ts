import { Saga } from '../../../application/saga.ts';
import { LOOSE_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose input cannot be stored: a bigint, which JSON does not have. */
export class BigIntInputSaga extends Saga<SampleState> {
  readonly type = 'input-bigint';

  protected override define(): void {
    this.step(LOOSE_A, { input: () => ({ big: BigInt(1) }) });
  }
}
