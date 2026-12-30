import type { Clock, IdGenerator } from '@platform/kernel';
import type { MessageEnvelope } from './message-envelope.ts';

/** Data `EnvelopeFactory` builds an envelope from. */
export interface CreateEnvelopeInput<T> {
  readonly type: string;
  readonly source: string;
  readonly data: T;
  readonly subject?: string;
  readonly traceparent?: string | null;
  readonly tenantId?: string;
  readonly actorId?: string;
}

/** Builds CloudEvents 1.0 envelopes with the injected clock and id generator. */
export class EnvelopeFactory {
  constructor(
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Builds an envelope.
   * Optional attributes without a value are omitted.
   * @param input Type, data and attributes.
   * @returns The envelope.
   */
  create<T>(input: CreateEnvelopeInput<T>): MessageEnvelope<T> {
    const traceparent = input.traceparent ?? null;
    return {
      specversion: '1.0',
      id: this.ids.next().toString(),
      type: input.type,
      source: input.source,
      time: this.clock.now().toISOString(),
      datacontenttype: 'application/json',
      data: input.data,
      ...(input.subject !== undefined ? { subject: input.subject } : {}),
      ...(traceparent === null ? {} : { traceparent }),
      ...(input.tenantId !== undefined ? { tenantid: input.tenantId } : {}),
      ...(input.actorId !== undefined ? { actorid: input.actorId } : {}),
    };
  }
}
