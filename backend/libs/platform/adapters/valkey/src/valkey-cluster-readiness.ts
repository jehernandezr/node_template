import { FailureKind } from '@platform/kernel';
import { TimerScheduler } from '@platform/primitives';
import type { Cluster } from 'iovalkey';
import { ValkeyClientStatus } from './valkey-client-status.enum.js';
import { ValkeyUnavailableError } from './valkey-unavailable.error.js';

/**
 * Holds a command or a subscription of a cluster client that is not ready until the client is ready again, for at
 * most one connect timeout. The client itself queues nothing, so what waits here is either sent once the client is
 * ready or refused without being sent again: a routine reconnect does not fail it, and a lost cluster never runs it
 * late.
 */
export class ValkeyClusterReadiness {
  /** How iovalkey refuses a command it did not send because the client is not ready and queues nothing. */
  private static readonly NOT_READY_MESSAGE =
    "Cluster isn't ready and enableOfflineQueue options is false";

  private readonly waiters = new Set<() => void>();

  /**
   * @param cluster The cluster client, which emits `ready` each time it connects.
   * @param boundMs How long a command waits for the client: one connect timeout.
   */
  constructor(
    private readonly cluster: Cluster,
    private readonly boundMs: number,
  ) {
    cluster.on('ready', () => this.release());
  }

  /**
   * Sends a command once the client is ready. A command the client refuses unsent because it lost the cluster while
   * the command was on its way, as when the server drops the connections, waits for the client once more and is
   * sent again.
   * @param command The command, for the error.
   * @param send Sends it through the client.
   * @returns What `send` returns.
   * @throws ValkeyUnavailableError without sending it when the client is closed for good or is not ready within one
   * connect timeout.
   */
  async run<T>(command: string, send: () => Promise<T>): Promise<T> {
    await this.ready(command);
    try {
      return await send();
    } catch (error) {
      if (!this.refusedUnsent(error)) {
        throw error;
      }
      await this.ready(command);
      return send();
    }
  }

  private async ready(command: string): Promise<void> {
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
      const cancel = TimerScheduler.armDetached(this.boundMs, () => {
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
