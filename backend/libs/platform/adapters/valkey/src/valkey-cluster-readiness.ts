import { type Clock, FailureKind } from '@platform/kernel';
import { TimerScheduler } from '@platform/primitives';
import type { Cluster } from 'iovalkey';
import { ValkeyClientStatus } from './valkey-client-status.enum.ts';
import { ValkeyUnavailableError } from './valkey-unavailable.error.ts';

/**
 * Holds a command or a subscription of a cluster client that is not ready until the client is ready again, for at
 * most one connect timeout from the call, resend included. The client itself queues nothing, so what waits here is
 * either sent once the client is ready or refused without being sent: a routine reconnect does not fail it, and a
 * lost cluster never runs it later than one connect timeout after the call.
 */
export class ValkeyClusterReadiness {
  /** How iovalkey refuses a command it did not send because the client is not ready and queues nothing. */
  private static readonly NOT_READY_MESSAGE =
    "Cluster isn't ready and enableOfflineQueue options is false";

  private readonly waiters = new Set<() => void>();

  /**
   * @param cluster The cluster client, which emits `ready` each time it connects.
   * @param boundMs How long a command may wait for the client, counted from the call: one connect timeout.
   * @param clock Reads the instants the deadline of each command is counted from.
   */
  constructor(
    private readonly cluster: Cluster,
    private readonly boundMs: number,
    private readonly clock: Clock,
  ) {
    cluster.on('ready', () => this.release());
  }

  /**
   * Sends a command once the client is ready. A command the client refuses unsent because it lost the cluster while
   * the command was on its way, as when the server drops the connections, waits for the client once more and is
   * sent again, within the same deadline of one connect timeout from the call.
   * @param command The command, for the error.
   * @param send Sends it through the client.
   * @returns What `send` returns.
   * @throws ValkeyUnavailableError without sending it when the client is closed for good or is not ready within one
   * connect timeout from the call.
   */
  async run<T>(command: string, send: () => Promise<T>): Promise<T> {
    const deadline = this.clock.now().getTime() + this.boundMs;
    await this.ready(command, deadline);
    try {
      return await send();
    } catch (error) {
      if (!this.refusedUnsent(error)) {
        throw error;
      }
      await this.ready(command, deadline);
      return send();
    }
  }

  private async ready(command: string, deadline: number): Promise<void> {
    const leftMs = deadline - this.clock.now().getTime();
    if (leftMs <= 0) {
      throw new ValkeyUnavailableError(command, FailureKind.Timeout);
    }
    if (this.cluster.status === ValkeyClientStatus.Ready) {
      return;
    }
    if (this.cluster.status === ValkeyClientStatus.End) {
      throw new ValkeyUnavailableError(command, FailureKind.Transient);
    }
    await new Promise<void>((resolve, reject) => {
      const release = (): void => {
        cancel();
        resolve();
      };
      const cancel = TimerScheduler.armDetached(leftMs, () => {
        this.waiters.delete(release);
        reject(new ValkeyUnavailableError(command, FailureKind.Timeout));
      });
      this.waiters.add(release);
    });
  }

  private refusedUnsent(error: unknown): boolean {
    return (
      error instanceof Error &&
      error.message === ValkeyClusterReadiness.NOT_READY_MESSAGE
    );
  }

  private release(): void {
    const waiting = [...this.waiters];
    this.waiters.clear();
    for (const release of waiting) {
      release();
    }
  }
}
