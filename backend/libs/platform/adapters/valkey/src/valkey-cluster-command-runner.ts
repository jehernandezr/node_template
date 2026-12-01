import { Command, type Cluster } from 'iovalkey';
import type { ValkeyArgument } from './valkey-argument.js';
import { ValkeyCommand } from './valkey-command.enum.js';
import type { ValkeyCommandRunner } from './valkey-command-runner.js';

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
 * argument instead of to a random node that answers `MOVED`.
 */
export class ValkeyClusterCommandRunner implements ValkeyCommandRunner {
  private static readonly FIRST_KEY: ReadonlySet<string> = new Set([
    ValkeyCommand.BloomReserve,
    ValkeyCommand.BloomInsert,
    ValkeyCommand.BloomExists,
  ]);

  constructor(private readonly cluster: Cluster) {}

  /**
   * Sends a command to the node that owns the slot of its keys.
   * @param command Command name.
   * @param args Its arguments.
   * @returns The raw reply.
   * @throws Error without sending it while the client has no slot map, since the client queues nothing.
   */
  async call(command: string, args: ValkeyArgument[]): Promise<unknown> {
    if (!ValkeyClusterCommandRunner.FIRST_KEY.has(command)) {
      return this.cluster.call(command, args);
    }
    const keyed = new FirstKeyCommand(command, args);
    this.cluster.sendCommand(keyed);
    return keyed.promise;
  }
}
