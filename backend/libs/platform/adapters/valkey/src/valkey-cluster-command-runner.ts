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

  /**
   * States in which a command is sent: before the first connection ends, when it waits for the slot map, and once
   * ready. In any other state the client is reconnecting after losing the cluster, and a queued command would run
   * whenever the cluster comes back, long after its caller gave up.
   */
  private static readonly SENDING: ReadonlySet<string> = new Set([
    'wait',
    'connecting',
    'connect',
    'ready',
  ]);

  constructor(private readonly cluster: Cluster) {}

  /**
   * Sends a command to the node that owns the slot of its keys.
   * @param command Command name.
   * @param args Its arguments.
   * @returns The raw reply.
   * @throws Error without sending it while the client reconnects after losing the cluster.
   */
  async call(command: string, args: ValkeyArgument[]): Promise<unknown> {
    const status = this.cluster.status;
    if (!ValkeyClusterCommandRunner.SENDING.has(status)) {
      throw new Error(`the Valkey cluster client is ${status}`);
    }
    if (!ValkeyClusterCommandRunner.FIRST_KEY.has(command)) {
      return this.cluster.call(command, args);
    }
    const keyed = new FirstKeyCommand(command, args);
    this.cluster.sendCommand(keyed);
    return keyed.promise;
  }
}
