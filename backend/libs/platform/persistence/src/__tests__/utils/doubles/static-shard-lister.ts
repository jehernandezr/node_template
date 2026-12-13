import type { ShardLocation } from '../../../model/shard-location.ts';
import { ShardLister } from '../../../ports/shard-lister.ts';

/**
 * `ShardLister` with a fixed list of shards, for tests and for the two-shard harness. A test that adds or removes
 * shards replaces `shards`, and `reads` counts the times the list was read.
 */
export class StaticShardLister extends ShardLister {
  reads = 0;

  constructor(public shards: readonly ShardLocation[]) {
    super();
  }

  override list(): Promise<readonly ShardLocation[]> {
    this.reads += 1;
    return Promise.resolve(this.shards);
  }
}
