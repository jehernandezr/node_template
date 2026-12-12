import type { RpcDefinition } from '@contracts/platform';
import { RpcOutcome } from '@platform/primitives';
import type { RpcMeta } from '../../../transport/rpc-meta.ts';
import type {
  HandlerInputOf,
  RpcOutputOf,
} from '../../../contract/rpc-io.type.ts';
import type { HandlerResult } from '../../handler-result.ts';
import { RpcHandler } from '../../rpc-handler.ts';

/** A programmed step: returns a value or throws, and can wait on a gate first. */
interface ScriptedStep {
  readonly throws: boolean;
  readonly value?: unknown;
  readonly error?: unknown;
  readonly gate?: Promise<void>;
}

/**
 * Test handler with programmed steps in order; the last one repeats. It counts
 * the RPCs and stores the input and the `RpcMeta` of each one. The returned
 * value is not validated here: this way a test can program a malformed
 * result on purpose.
 */
export class ScriptedHandler<
  S extends RpcDefinition = RpcDefinition,
> extends RpcHandler<S> {
  calls = 0;
  readonly inputs: unknown[] = [];
  readonly contexts: RpcMeta[] = [];
  private readonly steps: ScriptedStep[] = [];

  /** Programs a result; `gate`, if given, holds the step until it resolves. */
  thenReturn(result: unknown, gate?: Promise<void>): this {
    this.steps.push({ throws: false, value: result, gate });
    return this;
  }

  /** Queues a step that throws `error`. */
  thenThrow(error: unknown): this {
    this.steps.push({ throws: true, error });
    return this;
  }

  override async handle(
    input: HandlerInputOf<S>,
    context: RpcMeta,
  ): Promise<HandlerResult<RpcOutputOf<S>>> {
    this.calls += 1;
    this.inputs.push(input);
    this.contexts.push(context);
    const step: ScriptedStep | undefined =
      this.steps[Math.min(this.calls, this.steps.length) - 1];
    if (step?.gate !== undefined) {
      await step.gate;
    }
    if (step?.throws === true) {
      throw step.error;
    }
    const result: unknown = step?.value ?? { outcome: RpcOutcome.success({}) };
    return result as HandlerResult<RpcOutputOf<S>>;
  }
}
