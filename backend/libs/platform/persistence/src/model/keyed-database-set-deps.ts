import type { Clock } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import type { CatalogDataSource } from '../catalog-data-source.ts';
import type { KeyRouteStore } from '../ports/key-route-store.ts';
import type { ShardLister } from '../ports/shard-lister.ts';
import type { ShardDataSources } from '../shard-data-sources.ts';

/** Collaborators of `KeyedDatabaseSet`. */
export interface KeyedDatabaseSetDeps {
  /** Connections to the shards of the set. */
  readonly shards: ShardDataSources;
  /** Connection to the catalog of the set. */
  readonly catalog: CatalogDataSource;
  /** Lists the shards of the set with their instance. */
  readonly lister: ShardLister;
  /** The shard of each key, in the catalog of the set. */
  readonly routes: KeyRouteStore;
  readonly clock: Clock;
  readonly logger: LoggerPort;
}
