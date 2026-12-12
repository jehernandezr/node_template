import { CallInvoker } from '../../modules/sagas/application/call-invoker.ts';
import { CallOutcome, isFinalOutcome } from '@platform/primitives';

/**
 * Fake versions of the services a saga calls: each call responds with success unless the test stores
 * another result for it, and a repeated call with the same key returns the stored final response without a second
 * effect, as a real participant does with its idempotency record, which does not store a transient failure.
 */
export class RecordingParticipants extends CallInvoker {
  private readonly calls: {
    callId: string;
    key: string;
    input: unknown;
  }[] = [];
  private readonly answered = new Map<string, CallOutcome<unknown>>();
  private readonly scripted = new Map<string, CallOutcome<unknown>[]>();
  private readonly effects = new Map<string, number>();

  /** The next call to `callId` responds with `outcome`. */
  answer(callId: string, outcome: CallOutcome<unknown>): void {
    this.scripted.set(callId, [...(this.scripted.get(callId) ?? []), outcome]);
  }

  /** The ids of the calls made, in order, including retries. */
  callIds(): string[] {
    return this.calls.map((call) => call.callId);
  }

  inputOf(callId: string): unknown {
    return this.calls.find((call) => call.callId === callId)?.input;
  }

  keysOf(callId: string): string[] {
    return this.calls
      .filter((call) => call.callId === callId)
      .map((call) => call.key);
  }

  /** How many times a call applied its effect, not counting responses repeated by key. */
  effectsOf(callId: string): number {
    return this.effects.get(callId) ?? 0;
  }

  override async invoke(
    callId: string,
    input: unknown,
    idempotencyKey: string,
  ): Promise<CallOutcome<unknown>> {
    this.calls.push({ callId, key: idempotencyKey, input });
    const replay = this.answered.get(idempotencyKey);
    if (replay !== undefined) {
      return replay;
    }
    const outcome =
      this.scripted.get(callId)?.shift() ?? CallOutcome.success({});
    this.effects.set(callId, this.effectsOf(callId) + 1);
    if (isFinalOutcome(outcome)) {
      this.answered.set(idempotencyKey, outcome);
    }
    return outcome;
  }
}
