import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { RpcInvoker } from '../../../application/rpc-invoker.ts';
import type { InvokeOptions } from '../../../application/rpc-invoker.ts';
import type { SagaRpcContext } from '../../../application/saga-instance.ts';

/** An RPC received by the fake participant. */
export interface RecordedRpc {
  readonly callId: string;
  readonly idempotencyKey: string;
  readonly input: unknown;
  readonly context: SagaRpcContext | undefined;
}

/** What the participant is built with. Everything is optional. */
export interface FakeParticipantOptions {
  /** Fixed date of the outputs, so the tests compare exact values. */
  readonly createdAt?: Date;
}

/**
 * Fake participant. Create calls create a resource and delete
 * calls remove it. A success is stored by idempotency key, so a
 * repeated call returns the stored result without a second effect. Create
 * results carry a date to exercise output normalization.
 */
export class FakeParticipant extends RpcInvoker {
  readonly calls: RecordedRpc[] = [];
  /** How many times the effect of each create call was applied. */
  readonly effects = new Map<string, number>();
  private readonly live = new Set<string>();
  private readonly results = new Map<string, RpcOutcome<unknown>>();
  private readonly scripted = new Map<
    string,
    (RpcOutcome<unknown> | Error)[]
  >();
  /** When the effects this participant creates were made, as its outputs report them. */
  readonly createdAt: Date;
  private sequence = 0;

  constructor(options: FakeParticipantOptions = {}) {
    super();
    this.createdAt = options.createdAt ?? new FixedClock().now();
  }

  /** Queues results for the next calls of `callId`. An `Error` is thrown. */
  script(callId: string, ...outcomes: (RpcOutcome<unknown> | Error)[]): void {
    this.scripted.set(callId, [
      ...(this.scripted.get(callId) ?? []),
      ...outcomes,
    ]);
  }

  get liveResources(): number {
    return this.live.size;
  }

  callIds(): string[] {
    return this.calls.map((call) => call.callId);
  }

  removes(): string[] {
    return this.callIds().filter((callId) => callId.includes('.remove.'));
  }

  /** Idempotency keys `callId` was called with, in order of arrival. */
  keysOf(callId: string): string[] {
    return this.calls
      .filter((call) => call.callId === callId)
      .map((call) => call.idempotencyKey);
  }

  /** Calls received with this idempotency key. */
  callsWithKey(key: string): RecordedRpc[] {
    return this.calls.filter((call) => call.idempotencyKey === key);
  }

  override async invoke(
    callId: string,
    input: unknown,
    idempotencyKey: string,
    options?: InvokeOptions,
  ): Promise<RpcOutcome<unknown>> {
    this.calls.push({
      callId,
      idempotencyKey,
      input,
      context: options?.context,
    });
    const replay = this.results.get(idempotencyKey);
    if (replay !== undefined) {
      return replay;
    }
    const scripted = this.scripted.get(callId)?.shift();
    if (scripted instanceof Error) {
      throw scripted;
    }
    if (scripted !== undefined) {
      return scripted;
    }
    const [name, verb] = callId.split('.');
    if (verb === 'remove') {
      this.live.delete((input as { id?: string }).id ?? '');
      const result = FakeParticipant.ok();
      this.results.set(idempotencyKey, result);
      return result;
    }
    this.sequence += 1;
    const id = `${name}-${this.sequence}`;
    this.live.add(id);
    this.effects.set(callId, (this.effects.get(callId) ?? 0) + 1);
    const result = FakeParticipant.ok({ id, at: this.createdAt });
    this.results.set(idempotencyKey, result);
    return result;
  }

  private static ok(output: unknown = {}): RpcOutcome<unknown> {
    return RpcOutcome.success(output);
  }
}
