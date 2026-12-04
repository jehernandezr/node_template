import { ReplicaRunners, type CatalogDataSource } from '@platform/persistence';
import type { EntityManager, QueryRunner } from 'typeorm';

/**
 * Gives the global catalog stores the `EntityManager` of their `DataSource`: replica, primary or transaction. A read
 * whose replica cannot be reached runs on the primary.
 */
export class CatalogEntityManagers {
  private static readonly DATABASE = 'catalog';

  /**
   * @param catalog The catalog `DataSource`.
   * @param replicas Opens the runner of a replica read, or of the primary when the replica is down.
   */
  constructor(
    private readonly catalog: CatalogDataSource,
    private readonly replicas: ReplicaRunners = new ReplicaRunners(),
  ) {}

  /**
   * Reads with a manager of the catalog replica.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   */
  async read<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    const dataSource = await this.catalog.get();
    return this.withRunner(
      await this.replicas.open(dataSource, CatalogEntityManagers.DATABASE),
      fn,
    );
  }

  /**
   * Reads from the catalog primary: for what was just committed and for decisions that do not tolerate replica lag.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   */
  async readPrimary<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    const dataSource = await this.catalog.get();
    return this.withRunner(dataSource.createQueryRunner('master'), fn);
  }

  /**
   * Writes in a transaction on the catalog primary.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   */
  async write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    const dataSource = await this.catalog.get();
    return dataSource.transaction((manager) => fn(manager));
  }

  private async withRunner<T>(
    runner: QueryRunner,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }
}
