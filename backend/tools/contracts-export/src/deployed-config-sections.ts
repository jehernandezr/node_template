import { AwsConfig, LongJobTasksConfig } from '@platform/adapters-aws';
import { ValkeyConfig } from '@platform/adapters-valkey';
import { AuthConfig } from '@platform/auth';
import { type ConfigSection, ServiceConfig } from '@platform/config';
import { HttpConfig } from '@platform/http';
import { LoggingConfig, TelemetryConfig } from '@platform/observability';
import { DatabaseConfig } from '@platform/persistence/config';
import {
  RegionsConfig,
  ShardDeclarationConfig,
  TenantWritesConfig,
} from '@platform/service';

/**
 * The configuration sections every deployed service validates besides its own schema: those the platform runtime
 * loads with the AWS and Valkey adapters, including the ECS task of heavy long jobs, the HTTP and observability
 * sections, the authentication every API uses and the shard declaration of the migrate task.
 */
export const DEPLOYED_CONFIG_SECTIONS: readonly ConfigSection<unknown>[] =
  Object.freeze([
    ServiceConfig,
    AwsConfig,
    LongJobTasksConfig,
    ValkeyConfig,
    DatabaseConfig,
    RegionsConfig,
    TenantWritesConfig,
    ShardDeclarationConfig,
    HttpConfig,
    LoggingConfig,
    TelemetryConfig,
    AuthConfig,
  ] as ConfigSection<unknown>[]);
