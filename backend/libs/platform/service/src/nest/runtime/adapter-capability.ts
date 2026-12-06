import type { DynamicModule } from '@nestjs/common';
import { ElastiCacheIamAuthTokenProvider } from '@platform/adapters-aws';
import { AwsModule } from '@platform/adapters-aws/nest';
import { ValkeyAuthMode } from '@platform/adapters-valkey';
import { ValkeyModule } from '@platform/adapters-valkey/nest';
import type { ConfigEnv } from '@platform/config';
import type { RuntimeAdapters } from './platform-runtime-options.ts';

/** Environment variables the adapter modules read while they are composed. */
enum AdapterVariable {
  ValkeyAuth = 'VALKEY_AUTH',
}

/** The AWS and Valkey adapter modules of a service, with the IAM token providers its environment asks for. */
export class AdapterCapability {
  /** Whether Valkey connects with an ElastiCache IAM token signed by the AWS adapter. */
  readonly elastiCacheIam: boolean;

  /**
   * @param serviceName Service name, the Valkey connection name.
   * @param env Environment variables.
   * @param adapters Adapters the runtime registers.
   * @param databaseIam Whether the database pool signs RDS IAM tokens.
   */
  constructor(
    private readonly serviceName: string,
    env: ConfigEnv,
    private readonly adapters: RuntimeAdapters,
    private readonly databaseIam: boolean,
  ) {
    const mode = env[AdapterVariable.ValkeyAuth];
    this.elastiCacheIam =
      adapters.aws &&
      adapters.valkey &&
      (mode === ValkeyAuthMode.Iam || mode === ValkeyAuthMode.IamServerless);
  }

  /**
   * `AwsModule` and `ValkeyModule`, each when its adapter is registered. They close their clients last on shutdown.
   * @returns The modules, AWS first.
   */
  modules(): DynamicModule[] {
    return [
      ...(this.adapters.aws
        ? [
            AwsModule.forRoot({
              elastiCache: this.elastiCacheIam,
              rdsIam: this.databaseIam,
            }),
          ]
        : []),
      ...(this.adapters.valkey
        ? [
            ValkeyModule.forRoot({
              connectionName: this.serviceName,
              ...(this.elastiCacheIam
                ? { authToken: ElastiCacheIamAuthTokenProvider }
                : {}),
            }),
          ]
        : []),
    ];
  }
}
