import { QueueLine } from '@platform/waiting-room';
import { LuaScript } from './lua-script.ts';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandExecutor } from './valkey-command-executor.ts';
import type { ValkeyKeyspace } from './valkey-keyspace.ts';

/**
 * Cross-process `QueueLine` on Valkey: a counter per room gives the places and a key per visitor remembers theirs, both
 * in one script so two nodes never give one place twice. The room id is a hash tag, so a room's keys share a cluster
 * slot. Keys are `<prefix>:waiting-room:{<room>}:line` and `<prefix>:waiting-room:{<room>}:visitor:<visitor>`.
 */
export class ValkeyQueueLine extends QueueLine {
  /**
   * KEYS[1] the room counter, KEYS[2] the visitor. ARGV[1] how long both live, in ms. Returns the visitor's place.
   */
  private static readonly PLACE = new LuaScript(`
local place = redis.call('GET', KEYS[2])
if place then
  return tonumber(place)
end
place = redis.call('INCR', KEYS[1])
redis.call('PEXPIRE', KEYS[1], ARGV[1])
redis.call('SET', KEYS[2], place, 'PX', ARGV[1])
return place
`);

  constructor(
    private readonly executor: ValkeyCommandExecutor,
    private readonly keyspace: ValkeyKeyspace,
  ) {
    super();
  }

  override async place(
    roomId: string,
    visitorId: string,
    ttlMs: number,
  ): Promise<number> {
    const reply = await this.executor.script(
      ValkeyQueueLine.PLACE,
      [
        this.lineKey(roomId),
        this.keyspace.key('waiting-room', `{${roomId}}`, 'visitor', visitorId),
      ],
      [ttlMs],
    );
    return this.executor.integer(ValkeyCommand.EvalSha, reply);
  }

  override async length(roomId: string): Promise<number> {
    const reply = this.executor.optionalString(
      ValkeyCommand.Get,
      await this.executor.run(ValkeyCommand.Get, [this.lineKey(roomId)]),
    );
    return reply === null ? 0 : Number(reply);
  }

  private lineKey(roomId: string): string {
    return this.keyspace.key('waiting-room', `{${roomId}}`, 'line');
  }
}
