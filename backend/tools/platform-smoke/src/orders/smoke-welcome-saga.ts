import { Saga } from '@platform/saga';
import { SmokeCalls } from './smoke-calls.ts';

/** State of the welcome saga. `failVerify` asks for the second step to fail, to test compensation. */
export interface SmokeWelcomeState {
  readonly orderId: string;
  readonly failVerify: boolean;
}

/** Reserves the stock and verifies the payment; if the verification fails, releases the reservation. */
export class SmokeWelcomeSaga extends Saga<SmokeWelcomeState> {
  readonly type = 'smoke-welcome';

  protected override define(): void {
    this.step(SmokeCalls.Reserve, {
      input: (state) => ({ orderId: state.orderId }),
      compensationInput: (state) => ({ orderId: state.orderId }),
    });
    this.step(SmokeCalls.Verify, {
      input: (state) => ({ orderId: state.orderId, fail: state.failVerify }),
    });
  }
}
