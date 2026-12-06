import { SagaDefinition, type SagaFlow } from '@platform/saga';
import { SmokeCalls } from './smoke-calls.js';

/** State of the welcome saga. `failVerify` asks for the second step to fail, to test compensation. */
export interface SmokeWelcomeState {
  readonly orderId: string;
  readonly failVerify: boolean;
}

/** Reserves the stock and verifies the payment; if the verification fails, releases the reservation. */
export class SmokeWelcomeSaga extends SagaDefinition<SmokeWelcomeState> {
  readonly type = 'smoke-welcome';

  protected override define(flow: SagaFlow<SmokeWelcomeState>): void {
    flow
      .step(SmokeCalls.Reserve)
      .input((state) => ({ orderId: state.orderId }))
      .compensationInput((state) => ({ orderId: state.orderId }))
      .step(SmokeCalls.Verify)
      .input((state) => ({ orderId: state.orderId, fail: state.failVerify }));
  }
}
