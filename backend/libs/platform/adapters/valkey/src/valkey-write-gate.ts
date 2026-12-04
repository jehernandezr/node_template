import { TenantWriteGate } from '@platform/sharding';
import { LuaScript } from './lua-script.js';
import { ValkeyCommand } from './valkey-command.enum.js';
import type { ValkeyCommandExecutor } from './valkey-command-executor.js';
import type { ValkeyKeyspace } from './valkey-keyspace.js';
import { ValkeyUnavailableError } from './valkey-unavailable.error.js';

/**
 * Valkey write gate: closing it means creating `<prefix>:tenant-write-gate:<tenant>` with the id of the move that
 * closes it. It does not touch the directory, so it works when another process owns the placement. Each service
 * closes its own, because each one's ACL only reaches its prefix. The key does not expire: only the move that closed
 * it opens it, with a compare-and-delete on its id, when switching directory or when cancelled. Each write
 * transaction of the service checks the key with an `EXISTS`; the guarantee that nothing reaches the source late
 * comes from the shard barrier, not from this check. When Valkey does not answer, the gate counts as closed: the
 * write waits and then answers `TENANT_MIGRATING` instead of reaching a shard a move may be leaving.
 */
export class ValkeyWriteGate extends TenantWriteGate {
  private static readonly KEY_TAG = 'tenant-write-gate';

  /** KEYS[1] gate key; ARGV[1] move id. Deletes only if the move closed the gate. */
  private static readonly OPEN = new LuaScript(`
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`);

  constructor(
    private readonly executor: ValkeyCommandExecutor,
    private readonly keyspace: ValkeyKeyspace,
  ) {
    super();
  }

  override async isClosed(tenantId: string): Promise<boolean> {
    try {
      const reply = await this.executor.run(ValkeyCommand.Exists, [
        this.keyOf(tenantId),
      ]);
      return Number(reply) > 0;
    } catch (error) {
      if (error instanceof ValkeyUnavailableError) {
        return true;
      }
      throw error;
    }
  }

  override async close(tenantId: string, moveId: string): Promise<void> {
    await this.executor.run(ValkeyCommand.Set, [
      this.keyOf(tenantId),
      moveId,
      'NX',
    ]);
  }

  override async open(tenantId: string, moveId: string): Promise<void> {
    await this.executor.script(
      ValkeyWriteGate.OPEN,
      [this.keyOf(tenantId)],
      [moveId],
    );
  }

  private keyOf(tenantId: string): string {
    return this.keyspace.key(ValkeyWriteGate.KEY_TAG, tenantId);
  }
}
