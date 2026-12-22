import type {
  DataKey,
  KeyContext,
  KeyManagement,
} from '../../../key-management.ts';

/** Delegates to a real `KeyManagement` and counts the calls, to see what the cipher caches. */
export class CountingKeyManagement implements KeyManagement {
  generated = 0;
  unwrapped = 0;

  constructor(private readonly inner: KeyManagement) {}

  /** Counts and delegates. */
  generateDataKey(context: KeyContext): Promise<DataKey> {
    this.generated += 1;
    return this.inner.generateDataKey(context);
  }

  /** Counts and delegates. */
  unwrapDataKey(wrapped: Buffer, context: KeyContext): Promise<Buffer> {
    this.unwrapped += 1;
    return this.inner.unwrapDataKey(wrapped, context);
  }
}
