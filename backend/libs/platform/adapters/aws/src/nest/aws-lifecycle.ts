import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ECSClient } from '@aws-sdk/client-ecs';
import type { LambdaClient } from '@aws-sdk/client-lambda';
import type { SNSClient } from '@aws-sdk/client-sns';
import type { SQSClient } from '@aws-sdk/client-sqs';
import { KmsKeysFactory } from '../kms/kms-keys-factory.ts';
import { S3FileStorageFactory } from '../s3/s3-file-storage-factory.ts';
import { SesEmailClient } from '../ses/ses-email-client.ts';
import {
  ECS_CLIENT,
  LAMBDA_CLIENT,
  SNS_CLIENT,
  SQS_CLIENT,
} from './aws.tokens.ts';

/**
 * Closes the SDK clients on shutdown. Queue consumption lives in
 * `SqsConsumerModule`, which is not global and is destroyed earlier, so no
 * poller is still using the clients when they are closed.
 */
@Injectable()
export class AwsLifecycle implements OnModuleDestroy {
  constructor(
    @Inject(SNS_CLIENT) private readonly sns: SNSClient,
    @Inject(SQS_CLIENT) private readonly sqs: SQSClient,
    @Inject(SesEmailClient) private readonly ses: SesEmailClient,
    @Inject(LAMBDA_CLIENT) private readonly lambda: LambdaClient,
    @Inject(S3FileStorageFactory) private readonly s3: S3FileStorageFactory,
    @Inject(KmsKeysFactory) private readonly kms: KmsKeysFactory,
    @Inject(ECS_CLIENT) private readonly ecs: ECSClient,
  ) {}

  /** Destroys the SQS, SNS, SES, Lambda, S3, KMS and ECS clients. */
  onModuleDestroy(): void {
    this.ecs.destroy();
    this.s3.close();
    this.kms.close();
    this.lambda.destroy();
    this.sqs.destroy();
    this.sns.destroy();
    this.ses.close();
  }
}
