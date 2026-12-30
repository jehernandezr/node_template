import type { Clock } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import { TimerScheduler } from '@platform/primitives';
import type { ClaimedRpc } from './claimed-rpc.ts';
import type { ProcessedRpcStore } from './processed-rpc-store.ts';

/** Settings for the lease renewal while a handler runs. */
export interface ClaimKeeperOptions {
  /** How often the lease is renewed. Defaults to 2 s. */
  readonly renewEveryMs?: number;
  /** How long the lease lasts from each renewal. Defaults to 10 s: several missed renewals before it expires. */
  readonly renewedLeaseMs?: number;
}

/**
 * Keeps the idempotency key alive while its handler runs: renews the lease every `renewEveryMs`. This way another
 * attempt with the same key only takes it if the owning process stopped renewing it, that is, if it crashed; a slow handler
 * never runs in parallel with a retry.
 */
export class ClaimKeeper {
  static readonly DEFAULT_RENEW_EVERY_MS = 2_000;
  static readonly DEFAULT_RENEWED_LEASE_MS = 10_000;

  private readonly renewEveryMs: number;
  private readonly renewedLeaseMs: number;

  constructor(
    private readonly store: ProcessedRpcStore,
    private readonly clock: Clock,
    options: ClaimKeeperOptions = {},
    private readonly logger?: LoggerPort,
  ) {
    this.renewEveryMs =
      options.renewEveryMs ?? ClaimKeeper.DEFAULT_RENEW_EVERY_MS;
    this.renewedLeaseMs =
      options.renewedLeaseMs ?? ClaimKeeper.DEFAULT_RENEWED_LEASE_MS;
  }

  /**
   * Runs `work` renewing the lease of `claimed` until it finishes. When done it stops renewing and waits for the renewal
   * in flight, so none is left dangling. A failed renewal does not stop the work: the next one tries again.
   * @param claimed Claimed call.
   * @param work Handler work.
   * @returns What `work` returns.
   */
  async during<T>(claimed: ClaimedRpc, work: () => Promise<T>): Promise<T> {
    let stopped = false;
    let inFlight: Promise<void> = Promise.resolve();
    let cancel: () => void = () => undefined;
    const schedule = (): void => {
      cancel = TimerScheduler.armDetached(this.renewEveryMs, () => {
        inFlight = this.renew(claimed).then(() => {
          if (!stopped) {
            schedule();
          }
        });
      });
    };
    schedule();
    try {
      return await work();
    } finally {
      stopped = true;
      cancel();
      await inFlight;
    }
  }

  private async renew(claimed: ClaimedRpc): Promise<void> {
    try {
      await this.store.renew(
        claimed.key,
        claimed.claimToken,
        this.clock.now().getTime() + this.renewedLeaseMs,
      );
    } catch (error) {
      this.logger?.warn('idempotency lease not renewed', {
        key: claimed.key,
        error,
      });
    }
  }
}
