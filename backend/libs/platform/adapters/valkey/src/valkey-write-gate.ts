import { TenantWriteGate } from '@platform/sharding';
import { LuaScript } from './lua-script.ts';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandExecutor } from './valkey-command-executor.ts';
import type { ValkeyKeyspace } from './valkey-keyspace.ts';
import { ValkeyUnavailableError } from './valkey-unavailable.error.ts';

/**
 * Valkey write gate: closing it means creating `<prefix>:tenant-write-gate:<tenant>` with the id of the move that
 * closes it. It does not touch the directory, so it works when another process owns the placement. Each service
 * closes its own, because each one's ACL only reaches its prefix. The key does not expire: only the move that closed
 * it opens it, with a compare-and-delete on its id, when switching directory or when cancelled. A key that holds `1`
 * was closed by a release that did not record the move: any move may take it over and open it. Each write
 * transaction of the service checks the key with an `EXISTS`; the guarantee that nothing reaches the source late
 * comes from the shard barrier, not from this check. When Valkey does not answer, the gate counts as closed: the
 * write waits and then answers `TENANT_MIGRATING` instead of reaching a shard a move may be leaving.
 */
export class ValkeyWriteGate extends TenantWriteGate {
  private static readonly KEY_TAG = 'tenant-write-gate';

  /** Value of a gate closed by a release that did not record the move. */
  private static readonly UNOWNED = '1';

  /**
   * KEYS[1] gate key; ARGV[1] move id; ARGV[2] unowned value. Closes the gate for the move when it is open or unowned,
   * and returns the move that holds it.
   */
  private static readonly CLOSE = new LuaScript(`
local holder = redis.call('GET', KEYS[1])
if holder == false or holder == ARGV[2] then
  redis.call('SET', KEYS[1], ARGV[1])
  return ARGV[1]
end
return holder
`);

  /**
   * KEYS[1] gate key; ARGV[1] move id; ARGV[2] unowned value. Deletes only if the move closed the gate or no move
   * owns it.
   */
  private static readonly OPEN = new LuaScript(`
local holder = redis.call('GET', KEYS[1])
if holder == ARGV[1] or holder == ARGV[2] then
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

  override async close(tenantId: string, moveId: string): Promise<boolean> {
    const holder = await this.executor.script(
      ValkeyWriteGate.CLOSE,
      [this.keyOf(tenantId)],
      [moveId, ValkeyWriteGate.UNOWNED],
    );
    return holder === moveId;
  }

  override async open(tenantId: string, moveId: string): Promise<void> {
    await this.executor.script(
      ValkeyWriteGate.OPEN,
      [this.keyOf(tenantId)],
      [moveId, ValkeyWriteGate.UNOWNED],
    );
  }

  private keyOf(tenantId: string): string {
    return this.keyspace.key(ValkeyWriteGate.KEY_TAG, tenantId);
  }
}
