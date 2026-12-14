import type { Valkey } from 'iovalkey';
import type { ValkeyArgument } from '../../../valkey-argument.ts';
import type { ValkeyCommandRunner } from '../../../valkey-command-runner.ts';

/**
 * Sends commands through a real connection and cuts that connection right after the first command answers, as a
 * network failure between two commands of one write would. Every later command fails as on a closed connection.
 */
export class ConnectionCutRunner implements ValkeyCommandRunner {
  private sent = 0;

  constructor(private readonly client: Valkey) {}

  /**
   * Sends the command, and cuts the connection once the first one has answered.
   * @param command Command name.
   * @param args Its arguments.
   * @returns The reply of the server.
   */
  async call(command: string, args: ValkeyArgument[]): Promise<unknown> {
    this.sent += 1;
    const reply = await this.client.call(command, args);
    if (this.sent === 1) {
      this.client.disconnect();
    }
    return reply;
  }
}
