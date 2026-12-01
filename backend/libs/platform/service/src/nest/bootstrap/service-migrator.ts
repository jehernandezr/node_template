import { DirectoryShardLister } from '@platform/adapters-postgres';
import { TelemetryBootstrap } from '@platform/observability/setup';
import {
  ShardedMigrationRunner,
  type MigrationReport,
  type ShardLister,
} from '@platform/persistence';
import { MigrationTarget } from '../../migration-target.enum.js';
import type { ServiceDefinition } from '../../service-definition.js';
import { ServiceDefinitionValidator } from '../../service-definition-validator.js';
import type { ServiceMigrationReport } from '../../service-migration-report.js';
import { ShardRegistrar } from '../../shards/shard-registrar.js';
import { ApplicationContextFactory } from './application-context-factory.js';
import { MigrationHostModule } from './migration-host.module.js';
import { NestApplicationContextFactory } from './nest-application-context-factory.js';
import type { ServiceMigratorOptions } from './service-migrator-options.js';

/**
 * Migrates the databases of a service with `ShardedMigrationRunner`. The service's `migrate` binary
 * calls it. Once the catalog is migrated, the `ShardRegistrar` inserts the declared shards into its directory, so the
 * shards target of the same run finds them.
 */
export class ServiceMigrator {
  /**
   * @param contexts Creates the context the migrations run in: `NestFactory` by default.
   */
  constructor(
    private readonly contexts: ApplicationContextFactory = new NestApplicationContextFactory(),
  ) {}

  /**
   * The migrator does not export telemetry: starting it disabled keeps the process from waiting for a collector.
   * @param definition Service definition.
   * @param target Shards, catalog or both.
   * @param options Environment and logger.
   * @returns What was migrated.
   */
  async run(
    definition: ServiceDefinition,
    target: MigrationTarget,
    options: ServiceMigratorOptions = {},
  ): Promise<ServiceMigrationReport> {
    new ServiceDefinitionValidator().validate(definition);
    const env = options.env ?? process.env;
    const telemetry = TelemetryBootstrap.startWith({
      serviceName: definition.name,
      disabled: true,
    });
    const app = await this.contexts.create(
      MigrationHostModule.forService(definition, env, telemetry),
      { logger: false, abortOnError: false },
    );
    try {
      return await this.migrate(
        target,
        app.get(ShardedMigrationRunner),
        app.get(DirectoryShardLister),
        app.get(ShardRegistrar),
      );
    } finally {
      await app.close();
    }
  }

  private async migrate(
    target: MigrationTarget,
    runner: ShardedMigrationRunner,
    lister: ShardLister,
    registrar: ShardRegistrar,
  ): Promise<ServiceMigrationReport> {
    if (target === MigrationTarget.Shards) {
      return {
        target,
        databases: await this.migrateShards(runner, lister),
        registrations: [],
      };
    }
    const catalog = await runner.migrateCatalog();
    const registrations = await registrar.register();
    const shards =
      target === MigrationTarget.All
        ? await this.migrateShards(runner, lister)
        : [];
    return { target, databases: [catalog, ...shards], registrations };
  }

  /** The databases are migrated one by one: a failure stops the run and the ones already migrated stay up to date. */
  private async migrateShards(
    runner: ShardedMigrationRunner,
    lister: ShardLister,
  ): Promise<readonly MigrationReport[]> {
    const reports: MigrationReport[] = [];
    for (const location of await lister.list()) {
      reports.push(await runner.migrateShard(location));
    }
    return reports;
  }
}
