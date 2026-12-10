import { Redactor, TraceContextRestorer, Tracing } from '../../index.ts';

/** Restorer whose active `traceparent` is fixed by the test instead of read from the active span. */
export class FixedTraceContextRestorer extends TraceContextRestorer {
  constructor(private readonly traceparent: string | null = null) {
    super(new Tracing(new Redactor()));
  }

  /** Returns the fixed `traceparent`, or `null` when the test set none. */
  override current(): string | null {
    return this.traceparent;
  }
}
