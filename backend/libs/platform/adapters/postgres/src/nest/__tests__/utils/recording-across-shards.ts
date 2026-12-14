import { FixedClock } from '@platform/kernel/test-utils';

import { RecordingLogger } from '@platform/observability/test-utils';
import {
  AcrossShards,
  ShardDataSources,
  type AcrossShardsOptions,
  type AcrossShardsResult,
  type ShardConnection,
} from '@platform/persistence';
import {
  FakeDataSourceFactory,
  FakeInstanceEndpointResolver,
  StaticShardLister,
} from '@platform/persistence/test-utils';

/** `AcrossShards` over no shard that records the options of each pass. */
export class RecordingAcrossShards extends AcrossShards {
  readonly calls: (AcrossShardsOptions | undefined)[] = [];

  constructor() {
    const clock = new FixedClock();
    super(
      new StaticShardLister([]),
      new ShardDataSources(
        new FakeDataSourceFactory(),
        new FakeInstanceEndpointResolver(),
        clock,
        { idleTtlMs: 60_000 },
      ),
      null,
      clock,
      new RecordingLogger(),
    );
  }

  override run<T>(
    fn: (connection: ShardConnection) => Promise<T>,
    options?: AcrossShardsOptions,
  ): Promise<AcrossShardsResult<T>> {
    this.calls.push(options);
    return super.run(fn, options);
  }
}
