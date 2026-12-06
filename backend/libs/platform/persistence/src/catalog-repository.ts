import type { EntityManager } from 'typeorm';
import type { CatalogDataSource } from './catalog-data-source.js';

/**
 * Base for the repositories of a service's indexes in its catalog (emails, credentials, slugs, prefixes): tables
 * read and written in the catalog database, outside any shard.
 */
export abstract class CatalogRepository {
  protected constructor(private readonly catalog: CatalogDataSource) {}

  /** Reads from the primary: an index is queried right after it is written. */
  protected async read<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const dataSource = await this.catalog.get();
    const runner = dataSource.createQueryRunner('master');
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }

  /** Writes in a transaction of its own on the catalog. */
  protected async write<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const dataSource = await this.catalog.get();
    return dataSource.transaction((manager) => fn(manager));
  }
}
