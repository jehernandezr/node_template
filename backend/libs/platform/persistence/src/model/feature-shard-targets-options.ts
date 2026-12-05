/** Options of `FeatureShardTargets`. */
export interface FeatureShardTargetsOptions {
  /** With `true`, without an active `ShardScope` a feature request fails with `PLATFORM.SHARDING.KEY_MISSING`. */
  readonly requireScope: boolean;
}
