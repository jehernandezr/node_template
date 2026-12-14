import type { ValkeyArgument } from '../../../valkey-argument.ts';
import type { ValkeyCommandRunner } from '../../../valkey-command-runner.ts';

/** A command runner that the client factory is still opening, for a test that needs its executor synchronously. */
export class DeferredCommandRunner implements ValkeyCommandRunner {
  /**
   * @param opening The runner once its client is open.
   */
  constructor(private readonly opening: Promise<ValkeyCommandRunner>) {}

  /**
   * Waits for the client and sends the command through it.
   * @param command Command name.
   * @param args Its arguments.
   * @returns The raw reply.
   */
  async call(command: string, args: ValkeyArgument[]): Promise<unknown> {
    return (await this.opening).call(command, args);
  }
}
