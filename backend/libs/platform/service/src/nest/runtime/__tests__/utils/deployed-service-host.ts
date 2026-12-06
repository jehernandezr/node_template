import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { ConfigEnv } from '@platform/config';
import { LocalOnlyAdapters } from '../../local-only-adapters.ts';
import { ServiceHostModule } from '../../service-host.module.ts';
import type { ServiceDefinition } from '../../../../service-definition.ts';

/**
 * Builds every provider of a service as a deployed process builds them, without connecting to anything, and runs the
 * start-up check of its platform ports. A service config test gives it the environment Terraform gives the service in
 * an environment, so a variable the stack does not set, a provider that fails to build or a port that resolves to an
 * in-process adapter fails the test before it fails a deploy. The AWS SDK of the process signs with fixed offline
 * credentials and never reads the credentials of the machine that runs the test.
 */
export class DeployedServiceHost {
  /**
   * The variables `service-base` adds to every service with a database and Valkey. Valkey is reached as a standalone
   * node: a cluster client would start refreshing its slots against the sample host, and the client mode does not
   * change which adapter binds a port.
   */
  static readonly SERVICE_BASE: ConfigEnv = {
    AWS_REGION: 'us-east-1',
    AWS_ACCOUNT_ID: '123456789012',
    MESSAGING_NAME_PREFIX: 'node-template',
    DB_AUTH: 'iam',
    DB_USER: 'service_app',
    DB_SSL: 'true',
    DB_CATALOG_NAME: 'service_catalog',
    VALKEY_HOST: 'cache.serverless.example.test',
    VALKEY_PORT: '6379',
    VALKEY_CLUSTER: 'false',
    VALKEY_TLS: 'true',
    VALKEY_AUTH: 'iam-serverless',
    VALKEY_USER: 'service',
    VALKEY_CACHE_NAME: 'cache',
  };

  /**
   * Process variables that point the AWS SDK at fixed offline credentials and away from every machine source. A
   * profile is cleared, because the SDK skips the environment credentials while one is named.
   */
  private static readonly OFFLINE_AWS: Readonly<
    Record<string, string | undefined>
  > = {
    AWS_ACCESS_KEY_ID: 'deployed-service-host',
    AWS_SECRET_ACCESS_KEY: 'deployed-service-host',
    AWS_SESSION_TOKEN: 'deployed-service-host',
    AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
    AWS_CONFIG_FILE: '/dev/null',
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_PROFILE: undefined,
  };

  /**
   * Builds the providers of a service and runs the check of its ports.
   * @param definition Service definition.
   * @param env Environment of the service, with its `DEPLOY_ENVIRONMENT`.
   * @param override Replaces providers before they are built, as a misconfigured process would bind them.
   * @returns The ports that resolve to an in-process adapter, as `Port: Adapter`; none for a service that may start.
   * @throws ConfigValidationError outside `local` when a port resolves to an in-process adapter, or when the
   * environment misses a variable a provider needs.
   */
  static async start(
    definition: ServiceDefinition,
    env: ConfigEnv,
    override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (
      builder,
    ) => builder,
  ): Promise<string[]> {
    const previous = DeployedServiceHost.useOfflineAws();
    try {
      return await DeployedServiceHost.check(definition, env, override);
    } finally {
      DeployedServiceHost.restore(previous);
    }
  }

  private static async check(
    definition: ServiceDefinition,
    env: ConfigEnv,
    override: (builder: TestingModuleBuilder) => TestingModuleBuilder,
  ): Promise<string[]> {
    const host = await override(
      Test.createTestingModule({
        imports: [
          ServiceHostModule.forService(definition, {
            env: { ...DeployedServiceHost.SERVICE_BASE, ...env },
          }),
        ],
      }),
    ).compile();
    try {
      const check = host.get(LocalOnlyAdapters);
      check.onModuleInit();
      return check.found();
    } finally {
      await host.close();
    }
  }

  private static useOfflineAws(): Map<string, string | undefined> {
    const previous = new Map<string, string | undefined>();
    for (const [name, value] of Object.entries(
      DeployedServiceHost.OFFLINE_AWS,
    )) {
      previous.set(name, process.env[name]);
      DeployedServiceHost.assign(name, value);
    }
    return previous;
  }

  private static restore(previous: Map<string, string | undefined>): void {
    for (const [name, value] of previous) {
      DeployedServiceHost.assign(name, value);
    }
  }

  private static assign(name: string, value: string | undefined): void {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
}
