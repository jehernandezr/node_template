import type { DataSource } from 'typeorm';
import type { DatabaseTarget } from '../model/database-target.ts';
import type { InstanceEndpoints } from '../model/instance-endpoints.ts';

/** Builds the (uninitialized) `DataSource` of a logical database. It is the seam that tests replace. */
export abstract class DataSourceFactory {
  /**
   * Creates the data source of a database.
   * @param target Database and its role.
   * @param endpoints Primary and replica hosts.
   * @returns The data source, not initialized.
   */
  abstract create(
    target: DatabaseTarget,
    endpoints: InstanceEndpoints,
  ): DataSource;
}
