import { AwsConfig } from '@platform/adapters-aws';
import { ValkeyConfig } from '@platform/adapters-valkey';
import { AuthConfig } from '@platform/auth';
import { type ConfigSection, ServiceConfig } from '@platform/config';
import { HttpConfig } from '@platform/http';
import { LoggingConfig, TelemetryConfig } from '@platform/observability';
import { DatabaseConfig } from '@platform/persistence/config';
import { RegionsConfig, TenantWritesConfig } from '@platform/service';

/**
 * The configuration sections every deployed service validates besides its own schema: those the platform runtime
 * loads with the AWS and Valkey adapters, the HTTP and observability sections and the authentication every API uses.
 */
export const DEPLOYED_CONFIG_SECTIONS: readonly ConfigSection<unknown>[] =
  Object.freeze([
    ServiceConfig,
    AwsConfig,
    ValkeyConfig,
    DatabaseConfig,
    RegionsConfig,
    TenantWritesConfig,
    HttpConfig,
    LoggingConfig,
    TelemetryConfig,
    AuthConfig,
  ] as ConfigSection<unknown>[]);
