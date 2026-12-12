import { Saga } from '../../../application/saga.ts';
import { LOOSE_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose input throws when built. */
export class ThrowingInputSaga extends Saga<SampleState> {
  readonly type = 'input-throws';

  protected override define(): void {
    this.step(LOOSE_A, {
      input: () => {
        throw new Error('cannot build');
      },
    });
  }
}
