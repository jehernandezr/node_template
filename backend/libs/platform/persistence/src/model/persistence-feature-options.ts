import type { EntityClass } from '../metadata/entity-metadata.js';

/** Module with per-shard data; its repository bases decide the key. */
export interface ShardedFeatureOptions {
  readonly entities: readonly EntityClass[];
}

/** Module with global catalog data. */
export interface CatalogFeatureOptions {
  readonly entities: readonly EntityClass[];
  readonly catalog: true;
}

/** Options of `PersistenceModule.forFeature`. */
export type PersistenceFeatureOptions =
  ShardedFeatureOptions | CatalogFeatureOptions;
