import { UnitLocks } from '@platform/holds';
import { LuaScript } from './lua-script.ts';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandExecutor } from './valkey-command-executor.ts';
import type { ValkeyKeyspace } from './valkey-keyspace.ts';
import { ValkeyUnexpectedReplyError } from './valkey-unexpected-reply.error.ts';

/**
 * Cross-process `UnitLocks` on Valkey: one key per unit holds its holder with a `PX` expiry, so an abandoned hold frees
 * itself. Each call runs as one script, so every unit is locked together or none is. The scope is a hash tag, so the
 * units of a resource share a cluster slot. Keys are `<prefix>:holds:{<scope>}:unit:<unit>`.
 */
export class ValkeyUnitLocks extends UnitLocks {
  /** KEYS the units, ARGV[1] the holder, ARGV[2] the time to live in ms. Returns the 1-based indexes of units held by others. */
  private static readonly ACQUIRE = new LuaScript(`
local held = {}
for index, key in ipairs(KEYS) do
  local holder = redis.call('GET', key)
  if holder and holder ~= ARGV[1] then
    held[#held + 1] = index
  end
end
if #held > 0 then
  return held
end
for _, key in ipairs(KEYS) do
  redis.call('SET', key, ARGV[1], 'PX', ARGV[2])
end
return held
`);

  /** KEYS the units, ARGV[1] the holder. Unlinks the keys the holder has and returns how many. */
  private static readonly RELEASE = new LuaScript(`
local count = 0
for _, key in ipairs(KEYS) do
  if redis.call('GET', key) == ARGV[1] then
    count = count + redis.call('UNLINK', key)
  end
end
return count
`);

  /** KEYS the units. Returns each holder, or an empty text for a free unit. */
  private static readonly HOLDERS = new LuaScript(`
local holders = {}
for index, key in ipairs(KEYS) do
  holders[index] = redis.call('GET', key) or ''
end
return holders
`);

  constructor(
    private readonly executor: ValkeyCommandExecutor,
    private readonly keyspace: ValkeyKeyspace,
  ) {
    super();
  }

  override async acquire(
    scope: string,
    units: readonly string[],
    holderId: string,
    ttlMs: number,
  ): Promise<readonly string[]> {
    const reply = await this.executor.script(
      ValkeyUnitLocks.ACQUIRE,
      this.keysOf(scope, units),
      [holderId, ttlMs],
    );
    if (
      !Array.isArray(reply) ||
      !reply.every(
        (index) =>
          Number.isSafeInteger(index) && index >= 1 && index <= units.length,
      )
    ) {
      throw new ValkeyUnexpectedReplyError(
        ValkeyCommand.EvalSha,
        'an array of unit indexes',
      );
    }
    return (reply as number[]).flatMap((index) => units[index - 1] ?? []);
  }

  override async release(
    scope: string,
    units: readonly string[],
    holderId: string,
  ): Promise<void> {
    await this.executor.script(
      ValkeyUnitLocks.RELEASE,
      this.keysOf(scope, units),
      [holderId],
    );
  }

  override async holders(
    scope: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const reply = await this.executor.script(
      ValkeyUnitLocks.HOLDERS,
      this.keysOf(scope, units),
      [],
    );
    if (
      !Array.isArray(reply) ||
      reply.length !== units.length ||
      !reply.every((holder) => typeof holder === 'string')
    ) {
      throw new ValkeyUnexpectedReplyError(
        ValkeyCommand.EvalSha,
        'an array of holders',
      );
    }
    return new Map(
      units.flatMap((unit, index) => {
        const holder = (reply as string[])[index] ?? '';
        return holder === '' ? [] : [[unit, holder] as const];
      }),
    );
  }

  private keysOf(scope: string, units: readonly string[]): string[] {
    return units.map((unit) =>
      this.keyspace.key('holds', `{${scope}}`, 'unit', unit),
    );
  }
}
