import type { DataSource } from 'typeorm';
import type { DatabaseTarget } from '../../../model/database-target.ts';
import type { InstanceEndpoints } from '../../../model/instance-endpoints.ts';
import { DataSourceFactory } from '../../../ports/data-source-factory.ts';
import type { EntityClass } from '../../../metadata/entity-metadata.ts';
import { StubDataSource } from './stub-data-source.ts';

/** `StubDataSource` whose `initialize` rejects: simulates a database that is down on first use. */
class FailingStubDataSource extends StubDataSource {
  override async initialize(): Promise<this> {
    this.initializeCalls += 1;
    throw new Error('initialize failed');
  }
}

/** `StubDataSource` whose `initialize` never settles: simulates a database that accepts no connection. */
class HangingStubDataSource extends StubDataSource {
  override initialize(): Promise<this> {
    this.initializeCalls += 1;
    return new Promise<this>(() => undefined);
  }
}

/**
 * Creates a `StubDataSource` per target, with the given entities, and stores what was created. `failNext` makes
 * the next `n` created ones fail on initialization, `hangFor` makes those of one database never finish it and
 * `failQueriesOn` makes the statements of one database reject.
 */
export class FakeDataSourceFactory extends DataSourceFactory {
  readonly created: StubDataSource[] = [];
  readonly targets: DatabaseTarget[] = [];
  readonly endpoints: InstanceEndpoints[] = [];
  private failures = 0;
  private readonly hanging = new Set<string>();
  private readonly queryFailures = new Map<string, Error>();

  constructor(private readonly entities: readonly EntityClass[] = []) {
    super();
  }

  failNext(count: number): void {
    this.failures = count;
  }

  /**
   * Makes every data source created from now on for `database` never finish its initialization.
   * @param database Logical database that accepts no connection.
   */
  hangFor(database: string): void {
    this.hanging.add(database);
  }

  /**
   * Makes the statements of every data source created from now on for `database` reject with `error`.
   * @param database Logical database whose statements fail.
   * @param error Error of each statement.
   */
  failQueriesOn(database: string, error: Error): void {
    this.queryFailures.set(database, error);
  }

  /**
   * The statements the created data sources ran, in the order they were created.
   * @returns The SQL of each `query` call.
   */
  queries(): string[] {
    return this.created.flatMap((source) =>
      source.runners.flatMap((runner) => runner.statements),
    );
  }

  override create(
    target: DatabaseTarget,
    endpoints: InstanceEndpoints,
  ): DataSource {
    const failing = this.failures > 0;
    if (failing) {
      this.failures -= 1;
    }
    const dataSource = this.hanging.has(target.database)
      ? new HangingStubDataSource(target.database, this.entities)
      : failing
        ? new FailingStubDataSource(target.database, this.entities)
        : new StubDataSource(target.database, this.entities);
    dataSource.queryFailure = this.queryFailures.get(target.database) ?? null;
    this.created.push(dataSource);
    this.targets.push(target);
    this.endpoints.push(endpoints);
    return dataSource;
  }
}
