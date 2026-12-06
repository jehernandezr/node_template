import { SagaDefinition } from '../../../definition/saga-definition.ts';
import type { SagaFlow } from '../../../definition/saga-flow.ts';
import { LOOSE_A } from './sample-calls.ts';
import type { SampleState } from './sample-state.ts';

/** A step whose input has a cycle: it is not JSON. */
export class CyclicInputSaga extends SagaDefinition<SampleState> {
  readonly type = 'input-cycle';
  private readonly cycle: Record<string, unknown> = {};

  constructor() {
    super();
    this.cycle.self = this.cycle;
  }

  protected override define(flow: SagaFlow<SampleState>): void {
    flow.step(LOOSE_A).input(() => this.cycle);
  }
}
