import {
  ShardDirectoryChangeCodec,
  ShardDirectoryChannel,
  type ShardDirectoryChangeHandler,
  type ShardDirectoryChanged,
} from '@platform/sharding';
import { ValkeyChannelSubscription } from './valkey-channel-subscription.ts';
import { ValkeyCommand } from './valkey-command.enum.ts';
import type { ValkeyCommandExecutor } from './valkey-command-executor.ts';
import type { ValkeyKeyspace } from './valkey-keyspace.ts';
import type { ValkeySubscriberSource } from './valkey-subscriber-source.ts';

/**
 * `ShardingEvent.ShardDirectoryChanged` on Valkey pub/sub. Delivery
 * is at most once and only to the processes connected at that moment, which
 * is what a cache invalidation needs: a process that misses a message
 * still finds the tombstone in the shared cache and drops its copy when
 * `localTtlMs` expires. The messaging bus can implement the same ports
 * when durable delivery is wanted.
 *
 * The channel is `<prefix>:sharding:directory-changed`: one per service keeps them
 * separate and stays inside the `&<prefix>:*` channel ACL of the
 * service user. Malformed messages and handler failures
 * go to `onError` and never stop the channel.
 */
export class ValkeyShardDirectoryChannel extends ShardDirectoryChannel {
  private readonly channel: string;
  private readonly subscription: ValkeyChannelSubscription<ShardDirectoryChanged>;

  constructor(
    private readonly executor: ValkeyCommandExecutor,
    subscribers: ValkeySubscriberSource,
    keyspace: ValkeyKeyspace,
    onError: (error: unknown) => void = () => undefined,
  ) {
    super();
    this.channel = keyspace.key('sharding', 'directory-changed');
    this.subscription = new ValkeyChannelSubscription(subscribers, {
      channel: this.channel,
      decode: (message) => ShardDirectoryChangeCodec.decode(message),
      expected: 'a ShardDirectoryChanged message',
      onError,
    });
  }

  override async publish(event: ShardDirectoryChanged): Promise<void> {
    await this.executor.run(ValkeyCommand.Publish, [
      this.channel,
      ShardDirectoryChangeCodec.encode(event),
    ]);
  }

  override subscribe(
    handler: ShardDirectoryChangeHandler,
  ): Promise<() => Promise<void>> {
    return this.subscription.add(handler);
  }
}
