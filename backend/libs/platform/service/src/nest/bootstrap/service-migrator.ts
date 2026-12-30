import type { INestApplicationContext } from '@nestjs/common';
import { DirectoryShardLister } from '@platform/adapters-postgres';
import { TelemetryBootstrap } from '@platform/observability/setup';
import {
  ShardedMigrationRunner,
  type MigrationReport,
  type ShardLister,
} from '@platform/persistence';
import type { ServiceDefinition } from '../../service-definition.ts';
import { ServiceDefinitionValidator } from '../../service-definition-validator.ts';
import { PooledShardMoveSides } from '../../shards/move/pooled-shard-move-sides.ts';
import type { ShardMoveReport } from '../../shards/move/shard-move-report.ts';
import type { ShardMoveRequest } from '../../shards/move/shard-move-request.ts';
import { ShardMover } from '../../shards/move/shard-mover.ts';
import { ShardRegistrar } from '../../shards/shard-registrar.ts';
import { ApplicationContextFactory } from './application-context-factory.ts';
import { MigrationHostModule } from './migration-host.module.ts';
import { NestApplicationContextFactory } from './nest-application-context-factory.ts';
import type { ConfigEnv } from '@platform/config';
import type { ShardRegistration } from '@platform/sharding';

/** Which databases `ServiceMigrator` migrates. */
export enum MigrationTarget {
  /** Only the catalog. */
  Catalog = 'catalog',
  /** Only the shards listed in the catalog directory. */
  Shards = 'shards',
  /** The catalog first and then the shards. */
  All = 'all',
}

/**
 * Result of `ServiceMigrator.run`: one entry per migrated database, in the order they were migrated, and the shards
 * registered in the catalog directory after the catalog migration.
 */
export interface ServiceMigrationReport {
  readonly target: MigrationTarget;
  readonly databases: readonly MigrationReport[];
  /** One entry per declared shard when the catalog was migrated; empty for the shards target. */
  readonly registrations: readonly ShardRegistration[];
}

/** Options of `ServiceMigrator.run`. */
export interface ServiceMigratorOptions {
  /** `process.env` by default. */
  readonly env?: ConfigEnv;
}

/** Exit code of a service's `migrate` binary. */
export enum MigrateExitCode {
  Success = 0,
  Failed = 1,
  Usage = 2,
}

/** The `migrate` subcommands that move a logical shard to another instance. */
export enum ShardMoveCommand {
  /** Copies the shard, freezes the source and switches the directory. */
  Move = 'move-shard',
  /** Stops a move that did not switch and opens the source again. */
  Abort = 'abort-shard-move',
}

/**
 * Migrates the databases of a service with `ShardedMigrationRunner`. The service's `migrate` binary
 * calls it. Once the catalog is migrated, the `ShardRegistrar` inserts the declared shards into its directory, so the
 * shards target of the same run finds them. The same binary moves a logical shard to another instance with
 * `ShardMover`.
 */
export class ServiceMigrator {
  /**
   * @param contexts Creates the context the migrations run in: `NestFactory` by default.
   * @param console Receives the report and the failures of `command`: the global console by default.
   */
  constructor(
    private readonly contexts: ApplicationContextFactory = new NestApplicationContextFactory(),
    private readonly console: Pick<
      Console,
      'log' | 'error'
    > = globalThis.console,
  ) {}

  /**
   * The whole `migrate` binary: reads the target from the first argument (`all` when absent), migrates, prints the
   * report as JSON and never throws.
   * @param definition Service definition.
   * @param args Command line arguments after the script.
   * @param options Environment.
   * @returns The exit code for the process.
   */
  async command(
    definition: ServiceDefinition,
    args: readonly string[],
    options: ServiceMigratorOptions = {},
  ): Promise<MigrateExitCode> {
    const requested = args[0] ?? MigrationTarget.All;
    const target = Object.values(MigrationTarget).find(
      (value) => value === requested,
    );
    const move = Object.values(ShardMoveCommand).find(
      (value) => value === requested,
    );
    const [, logicalShard, instance] = args;
    if (
      target === undefined &&
      (move === undefined || !logicalShard || !instance)
    ) {
      this.console.error(
        `Usage: migrate [${Object.values(MigrationTarget).join('|')}]\n` +
          `       migrate ${Object.values(ShardMoveCommand).join('|')} <logical shard> <instance>`,
      );
      return MigrateExitCode.Usage;
    }
    try {
      const report =
        target === undefined
          ? await this.moveShard(
              definition,
              move ?? ShardMoveCommand.Move,
              { logicalShard: logicalShard ?? '', target: instance ?? '' },
              options,
            )
          : await this.run(definition, target, options);
      this.console.log(JSON.stringify(report));
      return MigrateExitCode.Success;
    } catch (error) {
      this.console.error(error);
      return MigrateExitCode.Failed;
    }
  }

  /**
   * Migrates the catalog, the shards or both.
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
    const app = await this.open(definition, options);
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

  /**
   * Moves a logical shard to another instance, or stops a move that did not switch.
   * @param definition Service definition.
   * @param command Move or abort.
   * @param request Shard and the instance it goes to.
   * @param options Environment.
   * @returns What was moved.
   * @throws ShardMoveError when the move cannot continue; the source keeps serving unless the directory switched.
   */
  async moveShard(
    definition: ServiceDefinition,
    command: ShardMoveCommand,
    request: ShardMoveRequest,
    options: ServiceMigratorOptions = {},
  ): Promise<ShardMoveReport> {
    const app = await this.open(definition, options);
    try {
      const mover = app.get(ShardMover);
      return command === ShardMoveCommand.Abort
        ? await mover.abort(request)
        : await mover.move(request);
    } finally {
      await app.get(PooledShardMoveSides).close();
      await app.close();
    }
  }

  /** The migrator does not export telemetry: starting it disabled keeps the process from waiting for a collector. */
  private open(
    definition: ServiceDefinition,
    options: ServiceMigratorOptions,
  ): Promise<INestApplicationContext> {
    new ServiceDefinitionValidator().validate(definition);
    const telemetry = TelemetryBootstrap.startWith({
      serviceName: definition.name,
      disabled: true,
    });
    return this.contexts.create(
      MigrationHostModule.forService(
        definition,
        options.env ?? process.env,
        telemetry,
      ),
      { logger: false, abortOnError: false },
    );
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
