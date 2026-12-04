import { DurationMs } from '@platform/kernel';
import { BackoffStrategy, RetryPolicy } from '@platform/primitives';

/** Default values of `MessagingModule`. */
export class MessagingDefaults {
  /** Ten attempts, from 1 s to 5 min, with full jitter. */
  static readonly RELAY_RETRY_POLICY = new RetryPolicy(
    10,
    1_000,
    300_000,
    BackoffStrategy.FullJitter,
  );
  static readonly OUTBOX_RETENTION_MS = 7 * DurationMs.Day;
  static readonly PROCESSED_RETENTION_MS = 30 * DurationMs.Day;
}
