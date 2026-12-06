import { Command, type Cluster } from 'iovalkey';
import type { ValkeyArgument } from './valkey-argument.ts';
import type { ValkeyClusterReadiness } from './valkey-cluster-readiness.ts';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandRunner } from './valkey-command-runner.ts';

/** A command whose first argument is its only key, for module commands iovalkey has no key positions for. */
class FirstKeyCommand extends Command {
  /**
   * Names the first argument as the key, so the cluster client sends the command to the node of its slot.
   * @returns The key.
   */
  override getKeys(): Array<string | Buffer> {
    const [key] = this.args;
    return key === undefined ? [] : [Buffer.isBuffer(key) ? key : String(key)];
  }
}

/**
 * Sends the commands of the adapters through a cluster client. iovalkey routes a command by the key positions of the
 * commands it knows; the Bloom module commands are not among them, so they go as commands keyed by their first
 * argument instead of to a random node that answers `MOVED`. A command sent while the client reconnects waits for it
 * to be ready, for at most one connect timeout, and is refused without being sent if it is not.
 */
export class ValkeyClusterCommandRunner implements ValkeyCommandRunner {
  private static readonly FIRST_KEY: ReadonlySet<string> = new Set([
    ValkeyCommand.BloomReserve,
    ValkeyCommand.BloomInsert,
    ValkeyCommand.BloomExists,
  ]);

  constructor(
    private readonly cluster: Cluster,
    private readonly readiness: ValkeyClusterReadiness,
  ) {}

  /**
   * Sends a command to the node that owns the slot of its keys.
   * @param command Command name.
   * @param args Its arguments.
   * @returns The raw reply.
   * @throws ValkeyUnavailableError without sending it when the client is not ready within one connect timeout.
   */
  call(command: string, args: ValkeyArgument[]): Promise<unknown> {
    return this.readiness.run(command, () => this.send(command, args));
  }

  private send(command: string, args: ValkeyArgument[]): Promise<unknown> {
    if (!ValkeyClusterCommandRunner.FIRST_KEY.has(command)) {
      return this.cluster.call(command, args);
    }
    const keyed = new FirstKeyCommand(command, args);
    this.cluster.sendCommand(keyed);
    return keyed.promise;
  }
}
