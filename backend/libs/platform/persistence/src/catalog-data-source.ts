import type { DataSource } from 'typeorm';
import type { DatabaseSettings } from './config/database.config.ts';
import { DatabaseKind } from './model/database-kind.enum.ts';
import type { DataSourceFactory } from './ports/data-source-factory.ts';
import type { InstanceEndpointResolver } from './ports/instance-endpoint-resolver.ts';

/** The `DataSource` of the global catalog (directory and reference tables). Created on first use. */
export class CatalogDataSource {
  private pending: Promise<DataSource> | null = null;
  private created: DataSource | null = null;

  constructor(
    private readonly factory: DataSourceFactory,
    private readonly endpoints: InstanceEndpointResolver,
    private readonly settings: Pick<
      DatabaseSettings,
      'DB_CATALOG_NAME' | 'DB_CATALOG_INSTANCE'
    >,
  ) {}

  /**
   * Returns the initialized catalog `DataSource`.
   * A failure leaves the field empty so the next call retries.
   * @returns The data source.
   */
  get(): Promise<DataSource> {
    if (this.pending !== null) {
      return this.pending;
    }
    const dataSource = this.factory.create(
      {
        kind: DatabaseKind.Catalog,
        instance: this.settings.DB_CATALOG_INSTANCE,
        database: this.settings.DB_CATALOG_NAME,
      },
      this.endpoints.resolve(this.settings.DB_CATALOG_INSTANCE),
    );
    this.created = dataSource;
    this.pending = dataSource.initialize().catch((error: unknown) => {
      this.pending = null;
      this.created = null;
      throw error;
    });
    return this.pending;
  }

  /** Closes the catalog connection on shutdown. */
  async close(): Promise<void> {
    try {
      if (this.created !== null && this.created.isInitialized) {
        await this.created.destroy();
      }
    } finally {
      this.pending = null;
      this.created = null;
    }
  }
}
