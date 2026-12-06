import { Module, type DynamicModule } from '@nestjs/common';
import { RdsIamDatabaseTokenProvider } from '@platform/adapters-aws';
import { AwsModule } from '@platform/adapters-aws/nest';
import {
  DirectoryShardLister,
  TypeOrmDirectoryStore,
} from '@platform/adapters-postgres';
import { PostgresPlatformModule } from '@platform/adapters-postgres/nest';
import type { ConfigEnv } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import { LoggerPort, type TelemetryHandle } from '@platform/observability';
import { ObservabilityModule } from '@platform/observability/nest';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardInstanceRegistry } from '@platform/sharding';
import { ShardingModule } from '@platform/sharding/nest';
import type { ServiceDefinition } from '../../service-definition.ts';
import { ServiceDatabaseSets } from '../../service-database-sets.ts';
import {
  ShardDeclarationConfig,
  type ShardDeclarationSettings,
} from '../../shards/shard-declaration.config.ts';
import { ShardRegistrar } from '../../shards/shard-registrar.ts';
import { KernelModule } from '@platform/kernel/nest';
import { DatabaseIamAuth } from '../runtime/database-iam-auth.ts';
import { RuntimeAdapterSelector } from '../runtime/runtime-adapter-selector.ts';

/**
 * Root module of the migrator. It only sets up the databases: there is no Valkey, messaging or jobs, because
 * migrating must not depend on anything other than PostgreSQL. With `DB_AUTH=iam` it adds the AWS adapter only to
 * sign the connection tokens of the owner role. `KernelModule` is required because `PostgresPlatformModule` and the
 * signer inject `Clock` and `IdGenerator`. The shard list is read from the catalog primary: the migrator connects only
 * as the owner role, which reaches no replica, and a replica could still lag behind a newly placed shard. The
 * `ShardRegistrar` registers the shards of `MIGRATE_SHARD_INSTANCES` through the insert-only registry of the directory.
 */
@Module({})
export class MigrationHostModule {
  /**
   * Composes the minimal module that runs the migrations of a service.
   * @param definition Service definition.
   * @param env Environment variables.
   * @param telemetry Telemetry handle, disabled for the migrator.
   * @returns The module.
   */
  static forService(
    definition: ServiceDefinition,
    env: ConfigEnv,
    telemetry: TelemetryHandle,
  ): DynamicModule {
    const databaseIam = DatabaseIamAuth.required(
      definition.name,
      env,
      new RuntimeAdapterSelector().awsConfigured(env),
    );
    return {
      module: MigrationHostModule,
      imports: [
        KernelModule,
        ConfigModule.forRoot({ schema: definition.configSchema, env }),
        ObservabilityModule.forRoot({ telemetry }),
        ...(databaseIam ? [AwsModule.forRoot({ rdsIam: true })] : []),
        PersistenceModule.forRoot({
          ...new ServiceDatabaseSets().merge(definition.migrations),
          shardLister: DirectoryShardLister,
          ...(databaseIam ? { tokens: RdsIamDatabaseTokenProvider } : {}),
        }),
        PostgresPlatformModule.forRoot({ directoryReadPrimary: true }),
        ShardingModule.forRoot({ directory: TypeOrmDirectoryStore }),
        ConfigModule.forFeature(ShardDeclarationConfig),
      ],
      providers: [
        { provide: ShardInstanceRegistry, useExisting: TypeOrmDirectoryStore },
        {
          provide: ShardRegistrar,
          useFactory: (
            registry: ShardInstanceRegistry,
            declaration: ShardDeclarationSettings,
            logger: LoggerPort,
          ) =>
            new ShardRegistrar(
              registry,
              declaration.MIGRATE_SHARD_INSTANCES,
              logger,
            ),
          inject: [
            ShardInstanceRegistry,
            ShardDeclarationConfig.token,
            LoggerPort,
          ],
        },
      ],
    };
  }
}
