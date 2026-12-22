import {
  ShardInstanceRegistry,
  ShardRegistrationOutcome,
  type ShardRegistration,
} from '@platform/sharding';

/** Registry over a map, with the semantics of the catalog directory: inserts, and moves a row only from the expected instance. */
export class InMemoryShardRegistry extends ShardInstanceRegistry {
  readonly instances = new Map<string, string>();

  /**
   * @param stored Rows the directory already holds, logical shard to instance.
   */
  constructor(stored: Readonly<Record<string, string>> = {}) {
    super();
    for (const [shard, instance] of Object.entries(stored)) {
      this.instances.set(shard, instance);
    }
  }

  override register(
    logicalShard: string,
    instance: string,
  ): Promise<ShardRegistration> {
    const stored = this.instances.get(logicalShard);
    if (stored === undefined) {
      this.instances.set(logicalShard, instance);
    }
    return Promise.resolve({
      logicalShard,
      declared: instance,
      stored: stored ?? instance,
      outcome:
        stored === undefined
          ? ShardRegistrationOutcome.Registered
          : stored === instance
            ? ShardRegistrationOutcome.Present
            : ShardRegistrationOutcome.Conflict,
    });
  }

  override relocate(
    logicalShard: string,
    from: string,
    to: string,
  ): Promise<boolean> {
    if (this.instances.get(logicalShard) !== from) {
      return Promise.resolve(false);
    }
    this.instances.set(logicalShard, to);
    return Promise.resolve(true);
  }
}
