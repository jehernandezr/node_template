import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Clock } from '@platform/kernel';
import { DataSource, type QueryRunner } from 'typeorm';
import { PersistenceError } from './errors/persistence-error.ts';
import type { MigrationStatement } from './model/migration-statement.ts';
import type { MigrationSourceRenderer } from './migration-source-renderer.ts';
import type { DatabaseSetDefinition } from './model/database-set-definition.ts';
import type { DatabaseEndpoint } from './model/database-endpoint.ts';

/** Data to generate a migration by comparing the entities with a temporary database. */
export interface MigrationGenerateRequest {
  /** Name in PascalCase, without the timestamp. */
  readonly name: string;
  /** Folder where the file is written (the service's `migrations/shard` or `migrations/catalog`). */
  readonly outputDir: string;
  /** Current entities and the existing migrations, to bring the temporary database to the previous state. */
  readonly definition: DatabaseSetDefinition;
  /** PostgreSQL server where the temporary database is created and dropped. */
  readonly server: DatabaseEndpoint;
  readonly user: string;
  readonly password: string;
}

/**
 * Generates a TypeORM migration: creates a temporary database, applies the existing migrations to it,
 * compares the schema with the entities and writes `<Name><timestamp>.ts` with `up` and `down`.
 */
export class MigrationGenerator {
  private static readonly NAME_PATTERN = /^[A-Z][A-Za-z0-9]*$/;

  constructor(
    private readonly clock: Clock,
    private readonly renderer: MigrationSourceRenderer,
  ) {}

  /**
   * Writes a migration with the difference between the entities and the migrated schema.
   * @returns the path of the written file, or `null` if the entities already match the migrations.
   * @param request Project, data set and name.
   */
  async generate(request: MigrationGenerateRequest): Promise<string | null> {
    if (!MigrationGenerator.NAME_PATTERN.test(request.name)) {
      throw PersistenceError.invalidConfiguration(
        'name',
        'PascalCase letters and digits',
      );
    }
    const timestamp = this.clock.now().getTime();
    const tempDb = `migration_tmp_${timestamp}`;
    const className = `${request.name}${timestamp}`;

    await this.onAdmin(request, (admin) => admin.createDatabase(tempDb));
    const temp = new DataSource({
      type: 'postgres',
      host: request.server.host,
      port: request.server.port,
      username: request.user,
      password: request.password,
      database: tempDb,
      entities: [...request.definition.entities],
      migrations: [...request.definition.migrations],
      synchronize: false,
      migrationsRun: false,
    });
    try {
      await temp.initialize();
      await temp.runMigrations({ transaction: 'each' });
      const diff = await temp.driver.createSchemaBuilder().log();
      if (diff.upQueries.length === 0) {
        return null;
      }
      const source = this.renderer.render(
        className,
        diff.upQueries.map((query) => this.statement(query)),
        [...diff.downQueries].reverse().map((query) => this.statement(query)),
      );
      await mkdir(request.outputDir, { recursive: true });
      const path = join(request.outputDir, `${timestamp}-${request.name}.ts`);
      await writeFile(path, source, 'utf8');
      return path;
    } finally {
      if (temp.isInitialized) {
        await temp.destroy();
      }
      await this.onAdmin(request, (admin) => admin.dropDatabase(tempDb, true));
    }
  }

  private adminDataSource(request: MigrationGenerateRequest): DataSource {
    return new DataSource({
      type: 'postgres',
      host: request.server.host,
      port: request.server.port,
      username: request.user,
      password: request.password,
      database: 'postgres',
    });
  }

  /** Runs an administration step outside any transaction, on the `postgres` database. */
  private async onAdmin(
    request: MigrationGenerateRequest,
    step: (admin: QueryRunner) => Promise<void>,
  ): Promise<void> {
    const admin = this.adminDataSource(request);
    await admin.initialize();
    const runner = admin.createQueryRunner();
    try {
      await step(runner);
    } finally {
      await runner.release();
      await admin.destroy();
    }
  }

  private statement(query: {
    readonly query: string;
    readonly parameters?: readonly unknown[];
  }): MigrationStatement {
    return { query: query.query, parameters: query.parameters };
  }
}
