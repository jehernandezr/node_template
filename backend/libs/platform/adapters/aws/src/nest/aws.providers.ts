import type { Abstract, Provider, Type } from '@nestjs/common';
import type { ECSClient } from '@aws-sdk/client-ecs';
import type { LambdaClient } from '@aws-sdk/client-lambda';
import type { SNSClient } from '@aws-sdk/client-sns';
import type { SESv2Client } from '@aws-sdk/client-sesv2';
import type { SQSClient } from '@aws-sdk/client-sqs';
import { Clock, IdGenerator } from '@platform/kernel';
import { TraceContextRestorer } from '@platform/observability';
import { LongJobTasks } from '@platform/scheduling';
import { AwsClientFactory } from '../aws-client-factory.ts';
import { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsMessagingNames } from '../aws-messaging-names.ts';
import { type AwsSettings, AwsConfig } from '../aws.config.ts';
import { AwsCredentialsProvider } from '../aws-credentials-provider.ts';
import { EcsLongJobTasks } from '../ecs/ecs-long-job-tasks.ts';
import {
  LongJobTasksConfig,
  type LongJobTasksSettings,
} from '../ecs/long-job-tasks.config.ts';
import { ElastiCacheIamAuthTokenProvider } from '../elasticache-iam-auth-token-provider.ts';
import { LambdaFunctionInvoker } from '../lambda/lambda-function-invoker.ts';
import { RdsIamDatabaseTokenProvider } from '../rds/rds-iam-database-token-provider.ts';
import { SdkClientCredentialsProvider } from '../sdk-client-credentials-provider.ts';
import { KmsKeysFactory } from '../kms/kms-keys-factory.ts';
import { S3FileStorageFactory } from '../s3/s3-file-storage-factory.ts';
import { SesEmailClient } from '../ses/ses-email-client.ts';
import { SnsSmsClient } from '../sns/sns-sms-client.ts';
import { SnsSqsEnvelopePublisher } from '../sns-sqs-envelope-publisher.ts';
import { SnsSqsMessageBus } from '../sns-sqs-message-bus.ts';
import { SqsDeadLetterQueues } from '../sqs-dead-letter-queues.ts';
import type { AwsModuleOptions } from './aws-module-options.ts';
import { AwsLifecycle } from './aws-lifecycle.ts';
import {
  ECS_CLIENT,
  LAMBDA_CLIENT,
  SES_CLIENT,
  SNS_CLIENT,
  SQS_CLIENT,
} from './aws.tokens.ts';

/**
 * Providers of `AwsModule`. All are built with `useFactory` because the core
 * of the library has no decorators; only `AwsLifecycle` is a Nest class.
 */
export class AwsProviders {
  /**
   * Builds the AWS providers of the enabled adapters.
   * @param options Region, endpoint and adapters to enable.
   * @returns The providers.
   */
  static build(options: AwsModuleOptions): Provider[] {
    const providers: Provider[] = [
      { provide: AwsClientFactory, useFactory: () => new AwsClientFactory() },
      {
        provide: AwsErrorTranslator,
        useFactory: () => new AwsErrorTranslator(),
      },
      {
        provide: SNS_CLIENT,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          factory.sns(settings),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: SQS_CLIENT,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          factory.sqs(settings),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: SES_CLIENT,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          factory.ses(settings),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: LAMBDA_CLIENT,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          factory.lambda(settings),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: ECS_CLIENT,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          factory.ecs(settings),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: LongJobTasks,
        useFactory: (ecs: ECSClient, settings: LongJobTasksSettings) => {
          const tasks = EcsLongJobTasks.settingsOf(settings);
          return tasks === null ? null : new EcsLongJobTasks(ecs, tasks);
        },
        inject: [ECS_CLIENT, LongJobTasksConfig.token],
      },
      {
        provide: LambdaFunctionInvoker,
        useFactory: (lambda: LambdaClient) => new LambdaFunctionInvoker(lambda),
        inject: [LAMBDA_CLIENT],
      },
      {
        provide: S3FileStorageFactory,
        useFactory: (
          settings: AwsSettings,
          factory: AwsClientFactory,
          errors: AwsErrorTranslator,
          clock: Clock,
        ) => new S3FileStorageFactory(factory.s3(settings), errors, clock),
        inject: [AwsConfig.token, AwsClientFactory, AwsErrorTranslator, Clock],
      },
      {
        provide: KmsKeysFactory,
        useFactory: (settings: AwsSettings, factory: AwsClientFactory) =>
          new KmsKeysFactory(factory.kms(settings)),
        inject: [AwsConfig.token, AwsClientFactory],
      },
      {
        provide: SesEmailClient,
        useFactory: (ses: SESv2Client, errors: AwsErrorTranslator) =>
          new SesEmailClient(ses, errors),
        inject: [SES_CLIENT, AwsErrorTranslator],
      },
      {
        provide: SnsSmsClient,
        useFactory: (sns: SNSClient, errors: AwsErrorTranslator) =>
          new SnsSmsClient(sns, errors),
        inject: [SNS_CLIENT, AwsErrorTranslator],
      },
      {
        provide: AwsMessagingNames,
        useFactory: (
          settings: AwsSettings,
          sqs: SQSClient,
          errors: AwsErrorTranslator,
        ) => new AwsMessagingNames(settings, sqs, errors),
        inject: [AwsConfig.token, SQS_CLIENT, AwsErrorTranslator],
      },
      {
        provide: SnsSqsEnvelopePublisher,
        useFactory: (
          sns: SNSClient,
          sqs: SQSClient,
          names: AwsMessagingNames,
          errors: AwsErrorTranslator,
        ) => new SnsSqsEnvelopePublisher(sns, sqs, names, errors),
        inject: [SNS_CLIENT, SQS_CLIENT, AwsMessagingNames, AwsErrorTranslator],
      },
      {
        provide: SqsDeadLetterQueues,
        useFactory: (
          sqs: SQSClient,
          names: AwsMessagingNames,
          settings: AwsSettings,
          errors: AwsErrorTranslator,
        ) => new SqsDeadLetterQueues(sqs, names, settings, errors),
        inject: [
          SQS_CLIENT,
          AwsMessagingNames,
          AwsConfig.token,
          AwsErrorTranslator,
        ],
      },
    ];
    if (options.messaging !== undefined) {
      const { topology, source } = options.messaging;
      providers.push({
        provide: SnsSqsMessageBus,
        useFactory: (
          publisher: SnsSqsEnvelopePublisher,
          clock: Clock,
          ids: IdGenerator,
          restorer: TraceContextRestorer,
        ) =>
          new SnsSqsMessageBus({
            topology,
            source,
            publisher,
            clock,
            ids,
            restorer,
          }),
        inject: [
          SnsSqsEnvelopePublisher,
          Clock,
          IdGenerator,
          TraceContextRestorer,
        ],
      });
    }
    providers.push({
      provide: AwsCredentialsProvider,
      useFactory: (sqs: SQSClient) => new SdkClientCredentialsProvider(sqs),
      inject: [SQS_CLIENT],
    });
    if (options.elastiCache === true) {
      providers.push({
        provide: ElastiCacheIamAuthTokenProvider,
        useFactory: (settings: AwsSettings, sqs: SQSClient, clock: Clock) =>
          new ElastiCacheIamAuthTokenProvider(
            settings.AWS_REGION,
            new SdkClientCredentialsProvider(sqs),
            clock,
          ),
        inject: [AwsConfig.token, SQS_CLIENT, Clock],
      });
    }
    if (options.rdsIam === true) {
      providers.push({
        provide: RdsIamDatabaseTokenProvider,
        useFactory: (settings: AwsSettings, sqs: SQSClient, clock: Clock) =>
          new RdsIamDatabaseTokenProvider(
            settings.AWS_REGION,
            new SdkClientCredentialsProvider(sqs),
            clock,
          ),
        inject: [AwsConfig.token, SQS_CLIENT, Clock],
      });
    }
    providers.push(AwsLifecycle);
    return providers;
  }

  /**
   * What other modules receive: the clients, the names and the ports that were registered.
   * @param options Region, endpoint and adapters to enable.
   * @returns The tokens.
   */
  static exports(
    options: AwsModuleOptions,
  ): Array<symbol | Type<unknown> | Abstract<unknown>> {
    const exported: Array<symbol | Type<unknown> | Abstract<unknown>> = [
      SNS_CLIENT,
      SQS_CLIENT,
      SesEmailClient,
      SnsSmsClient,
      S3FileStorageFactory,
      KmsKeysFactory,
      LambdaFunctionInvoker,
      LongJobTasks,
      AwsErrorTranslator,
      AwsMessagingNames,
      SnsSqsEnvelopePublisher,
      SqsDeadLetterQueues,
      AwsCredentialsProvider,
    ];
    if (options.messaging !== undefined) {
      exported.push(SnsSqsMessageBus);
    }
    if (options.elastiCache === true) {
      exported.push(ElastiCacheIamAuthTokenProvider);
    }
    if (options.rdsIam === true) {
      exported.push(RdsIamDatabaseTokenProvider);
    }
    return exported;
  }
}
