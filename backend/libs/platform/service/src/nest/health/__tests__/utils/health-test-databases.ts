import { FixedClock } from '@platform/kernel/test-utils';

import { CatalogDataSource, ShardDataSources } from '@platform/persistence';
import {
  FakeDataSourceFactory,
  FakeInstanceEndpointResolver,
} from '@platform/persistence/test-utils';

/**
 * The catalog and shard connections of a service over stub data sources, for the database health checks. `factory`
 * records what was opened and run, and makes the statements of a database fail.
 */
export class HealthTestDatabases {
  static readonly CATALOG = 'svc_catalog';

  readonly factory = new FakeDataSourceFactory();
  readonly catalog = new CatalogDataSource(
    this.factory,
    new FakeInstanceEndpointResolver(),
    {
      DB_CATALOG_NAME: HealthTestDatabases.CATALOG,
      DB_CATALOG_INSTANCE: 'main',
    },
  );
  readonly shards = new ShardDataSources(
    this.factory,
    new FakeInstanceEndpointResolver(),
    new FixedClock(),
    { idleTtlMs: 60_000 },
  );

  /**
   * The databases opened so far, in order.
   * @returns Their names.
   */
  opened(): string[] {
    return this.factory.targets.map((target) => target.database);
  }
}
