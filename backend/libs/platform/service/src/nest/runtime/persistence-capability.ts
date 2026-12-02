import type { DynamicModule } from '@nestjs/common';
import { RdsIamDatabaseTokenProvider } from '@platform/adapters-aws';
import {
  DirectoryShardLister,
  TypeOrmDirectoryStore,
} from '@platform/adapters-postgres';
import { PostgresPlatformModule } from '@platform/adapters-postgres/nest';
import {
  ValkeyRoutingCache,
  ValkeyShardDirectoryChannel,
  ValkeyWriteGate,
} from '@platform/adapters-valkey';
import type { ConfigEnv } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { ShardingModule } from '@platform/sharding/nest';
import { InvalidServiceDefinitionError } from '../../errors/invalid-service-definition.error.js';
import {
  RegionsConfig,
  type RegionsSettings,
} from '../../regions/regions.config.js';
import { TenantWriteGateKind } from '../../regions/tenant-write-gate-kind.enum.js';
import {
  TenantWritesConfig,
  tenantWritesConfigSchema,
  type TenantWritesSettings,
} from '../../regions/tenant-writes.config.js';
import type { ServiceDefinition } from '../../service-definition.js';
import { ServiceDatabaseSets } from '../../service-database-sets.js';
import type { RuntimeAdapters } from './platform-runtime-options.js';

/**
 * The databases of a service: the sharded persistence over its catalog and shard sets, the platform tables of
 * PostgreSQL and the shard router with its write gate for tenant moves.
 */
export class PersistenceCapability {
  /** How often a waiting write checks the gate again. */
  private static readonly WRITE_GATE_POLL_MS = 100;

  /**
   * @param definition Service definition.
   * @param env Environment variables.
   * @param adapters Adapters the runtime registers.
   * @param databaseIam Whether the pool signs RDS IAM tokens.
   */
  constructor(
    private readonly definition: ServiceDefinition,
    private readonly env: ConfigEnv,
    private readonly adapters: RuntimeAdapters,
    private readonly databaseIam: boolean,
  ) {}

  /**
   * `PersistenceModule`, `PostgresPlatformModule` and `ShardingModule`, in that order.
   * @returns The modules.
   * @throws InvalidServiceDefinitionError if `TENANT_WRITE_GATE` is not a known value or asks for Valkey without Valkey.
   */
  modules(): DynamicModule[] {
    const sets = new ServiceDatabaseSets().merge(this.definition.migrations);
    return [
      PersistenceModule.forRoot({
        shard: sets.shard,
        catalog: sets.catalog,
        defaultSharding: {
          key: this.definition.sharding?.defaultKey ?? ShardKey.Tenant,
        },
        requireScope: this.definition.sharding?.requireScope ?? false,
        shardLister: DirectoryShardLister,
        tenantMoves: true,
        ...(this.databaseIam ? { tokens: RdsIamDatabaseTokenProvider } : {}),
      }),
      PostgresPlatformModule.forRoot(),
      this.shardingModule(),
    ];
  }

  /**
   * The router rejects tenants of another region with the URL of their API (`REGIONS` and `SERVICE_REGION`), and the
   * write gate for moves is closed in the directory or, with `TENANT_WRITE_GATE=valkey`, in Valkey.
   */
  private shardingModule(): DynamicModule {
    return ShardingModule.forRootAsync({
      imports: [
        ConfigModule.forFeature(RegionsConfig),
        ConfigModule.forFeature(TenantWritesConfig),
      ],
      useFactory: (regions: RegionsSettings, writes: TenantWritesSettings) => ({
        router: {
          currentRegion: regions.SERVICE_REGION,
          regions: regions.REGIONS,
        },
        writeWait: {
          maxWaitMs: writes.TENANT_MOVE_MAX_WAIT_MS,
          pollMs: PersistenceCapability.WRITE_GATE_POLL_MS,
        },
      }),
      inject: [RegionsConfig.token, TenantWritesConfig.token],
      directory: TypeOrmDirectoryStore,
      ...(this.adapters.valkey
        ? {
            routingCache: ValkeyRoutingCache,
            channel: ValkeyShardDirectoryChannel,
          }
        : {}),
      ...(this.writeGate() === TenantWriteGateKind.Valkey
        ? { writeGate: ValkeyWriteGate }
        : {}),
    });
  }

  /**
   * The gate is chosen when composing the modules, before the configuration context exists, so its
   * section is validated here with the same schema that later injects it.
   */
  private writeGate(): TenantWriteGateKind {
    const parsed = tenantWritesConfigSchema.safeParse(this.env);
    if (!parsed.success) {
      throw new InvalidServiceDefinitionError(
        this.definition.name,
        `TENANT_WRITE_GATE must be one of ${Object.values(TenantWriteGateKind).join(', ')} and TENANT_MOVE_MAX_WAIT_MS a number of milliseconds`,
      );
    }
    const kind = parsed.data.TENANT_WRITE_GATE;
    if (kind === TenantWriteGateKind.Valkey && !this.adapters.valkey) {
      throw new InvalidServiceDefinitionError(
        this.definition.name,
        'TENANT_WRITE_GATE=valkey needs Valkey configured',
      );
    }
    return kind;
  }
}
