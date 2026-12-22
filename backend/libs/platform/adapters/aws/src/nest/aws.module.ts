import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { AwsConfig } from '../aws.config.ts';
import { LongJobTasksConfig } from '../ecs/long-job-tasks.config.ts';
import type { AwsModuleOptions } from './aws-module-options.ts';
import { AwsProviders } from './aws.providers.ts';

/**
 * Wiring of the AWS adapter: SNS, SQS and SES clients, physical names,
 * error translator, publisher and bus over SNS and SQS, the ElastiCache
 * IAM token provider and the ECS tasks of the long jobs. It is global and closes the clients in its
 * `onModuleDestroy`: Nest destroys global modules after the others,
 * so queue consumption (`SqsConsumerModule`, which is not global) has already
 * stopped. It only has `forRoot`: its options (the topology) do not come from the
 * environment, and which providers it registers depends on them.
 */
@Module({})
export class AwsModule {
  /**
   * Registers the AWS clients and adapters.
   * @param options Region, endpoint and adapters to enable.
   * @returns The module.
   */
  static forRoot(options: AwsModuleOptions = {}): DynamicModule {
    return {
      module: AwsModule,
      global: true,
      imports: [
        ConfigModule.forFeature(AwsConfig),
        ConfigModule.forFeature(LongJobTasksConfig),
      ],
      providers: AwsProviders.build(options),
      exports: AwsProviders.exports(options),
    };
  }
}
