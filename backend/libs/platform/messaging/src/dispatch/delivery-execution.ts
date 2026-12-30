import { context, SpanKind } from '@opentelemetry/api';
import type { TraceContextRestorer, Tracing } from '@platform/observability';
import type { MessageEnvelope } from '../envelope/message-envelope.ts';
import type { ClaimGuard } from './claim-guard.ts';
import {
  ClaimOutcomeKind,
  type AcquiredMessageClaim,
} from './claim-outcome.ts';
import type { DeliveryClassifier } from './delivery-classifier.ts';
import type { DispatchOptions } from './dispatch-options.ts';
import type { DispatchResult } from './dispatch-result.ts';
import { DispatchOutcome } from './dispatch-outcome.enum.ts';
import type { MessageDispatcherOptions } from './message-dispatcher-options.ts';
import type { PreparedDelivery } from './handler-registry.ts';

/** Attributes of the consumer span of each delivery (OpenTelemetry semantic conventions). */
export enum MessagingSpanAttribute {
  OperationType = 'messaging.operation.type',
  DestinationName = 'messaging.destination.name',
  MessageId = 'messaging.message.id',
  EventType = 'cloudevents.event_type',
}

/** Value of `messaging.operation.type` for a delivery a consumer handles. */
export enum MessagingOperationType {
  Process = 'process',
}

/** How far the execution got, to decide what an error means. */
enum Stage {
  /** While opening the context or taking the claim: infrastructure failure. */
  Claim = 'claim',
  Handler = 'handler',
  Complete = 'complete',
  Done = 'done',
}

interface RunState {
  stage: Stage;
  claim: AcquiredMessageClaim | null;
  /** Set when the claim decided the result without running the handler. */
  result: DispatchResult | null;
}

/**
 * Runs an already validated delivery: takes the claim, runs the handler and
 * completes the claim, inside a consumer span that continues the trace of the
 * envelope.
 */
export class DeliveryExecution {
  constructor(
    private readonly claimGuard: ClaimGuard,
    private readonly classifier: DeliveryClassifier,
    private readonly tracing: Tracing,
    private readonly restorer: TraceContextRestorer,
    private readonly runInContext: MessageDispatcherOptions['runInContext'],
    private readonly consumer: string,
  ) {}

  /**
   * The effects may have been rolled back along with the complete failure.
   * @param envelope Delivered envelope.
   * @param delivery Handler and parsed data.
   * @param fingerprint Fingerprint of the message.
   * @param options Dispatch options.
   * @returns The result.
   */
  async execute(
    envelope: MessageEnvelope,
    delivery: PreparedDelivery,
    fingerprint: string,
    options: DispatchOptions,
  ): Promise<DispatchResult> {
    const state: RunState = {
      stage: Stage.Claim,
      claim: null,
      result: null,
    };
    try {
      await context.with(this.restorer.contextFrom(envelope.traceparent), () =>
        this.traced(envelope, delivery, fingerprint, options, state),
      );
    } catch (err) {
      switch (state.stage) {
        case Stage.Handler:
          return this.classifier.failure(envelope.id, err, options, false);
        case Stage.Complete:
          return this.classifier.failure(envelope.id, err, options, true);
        case Stage.Claim:
        case Stage.Done:
          return this.classifier.failure(envelope.id, err, options, true);
      }
    }
    return (
      state.result ?? { outcome: DispatchOutcome.Processed, id: envelope.id }
    );
  }

  private traced(
    envelope: MessageEnvelope,
    delivery: PreparedDelivery,
    fingerprint: string,
    options: DispatchOptions,
    state: RunState,
  ): Promise<void> {
    const run = () => this.run(envelope, delivery, fingerprint, options, state);
    return this.tracing.withSpan(
      `${envelope.type} process`,
      () =>
        this.runInContext ? this.runInContext(delivery.envelope, run) : run(),
      {
        kind: SpanKind.CONSUMER,
        attributes: {
          [MessagingSpanAttribute.OperationType]:
            MessagingOperationType.Process,
          [MessagingSpanAttribute.DestinationName]: this.consumer,
          [MessagingSpanAttribute.MessageId]: envelope.id,
          [MessagingSpanAttribute.EventType]: envelope.type,
        },
      },
    );
  }

  /**
   * The claim is released here, still inside the delivery context: in a sharded service, the store only knows which shard to go to while that context is open.
   */
  private async run(
    envelope: MessageEnvelope,
    delivery: PreparedDelivery,
    fingerprint: string,
    options: DispatchOptions,
    state: RunState,
  ): Promise<void> {
    const outcome = await this.claimGuard.claim(
      envelope,
      fingerprint,
      this.consumer,
      options,
    );
    if (outcome.kind === ClaimOutcomeKind.Settled) {
      state.result = outcome.result;
      state.stage = Stage.Done;
      return;
    }
    state.claim = outcome.claim;
    try {
      state.stage = Stage.Handler;
      await delivery.run();

      state.stage = Stage.Complete;
      await this.claimGuard.complete(outcome.claim);
    } catch (err) {
      await this.releaseHeld(state);
      throw err;
    }
    state.stage = Stage.Done;
  }

  private async releaseHeld(state: RunState): Promise<void> {
    if (state.claim === null) return;
    await this.claimGuard.release(state.claim);
    state.claim = null;
  }
}
