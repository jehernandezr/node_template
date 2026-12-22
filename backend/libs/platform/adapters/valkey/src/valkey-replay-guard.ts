import { Guard } from '@platform/kernel';
import { ReplayGuard } from '@platform/webhooks';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandExecutor } from './valkey-command-executor.ts';
import type { ValkeyKeyspace } from './valkey-keyspace.ts';

/**
 * Cross-process `ReplayGuard` on Valkey: `SET NX PX` takes a message key once, and Valkey forgets it when it expires.
 * The keys are `<prefix>:replay:<key>`.
 */
export class ValkeyReplayGuard extends ReplayGuard {
  constructor(
    private readonly executor: ValkeyCommandExecutor,
    private readonly keyspace: ValkeyKeyspace,
  ) {
    super();
  }

  /** @throws GuardViolationError with an empty key or a `ttlMs` that is not a positive integer. */
  override async claim(key: string, ttlMs: number): Promise<boolean> {
    Guard.default.nonEmpty('key', key);
    Guard.default.positiveInteger('ttlMs', ttlMs);
    const reply = await this.executor.run(ValkeyCommand.Set, [
      this.keyspace.key('replay', key),
      '1',
      'NX',
      'PX',
      ttlMs,
    ]);
    return reply === 'OK';
  }
}
