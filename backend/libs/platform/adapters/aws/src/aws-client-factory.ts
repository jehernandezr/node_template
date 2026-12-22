import { ECSClient } from '@aws-sdk/client-ecs';
import { KMSClient } from '@aws-sdk/client-kms';
import { LambdaClient } from '@aws-sdk/client-lambda';
import { S3Client } from '@aws-sdk/client-s3';
import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { SNSClient } from '@aws-sdk/client-sns';
import { SQSClient } from '@aws-sdk/client-sqs';
import type { AwsSettings } from './aws.config.ts';

/** What the factory needs to point to AWS or to the emulator. */
export type AwsClientSettings = Pick<
  AwsSettings,
  'AWS_REGION' | 'AWS_ENDPOINT_URL'
>;

/**
 * Creates the SDK clients with the region and, locally, the emulator
 * endpoint. Whoever creates them closes them with `destroy()`.
 */
export class AwsClientFactory {
  /**
   * Creates the SNS client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  sns(settings: AwsClientSettings): SNSClient {
    return new SNSClient(this.options(settings));
  }

  /**
   * Creates the SQS client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  sqs(settings: AwsClientSettings): SQSClient {
    return new SQSClient(this.options(settings));
  }

  /**
   * Creates the SES client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  ses(settings: AwsClientSettings): SESv2Client {
    return new SESv2Client(this.options(settings));
  }

  /**
   * Creates the Lambda client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  lambda(settings: AwsClientSettings): LambdaClient {
    return new LambdaClient(this.options(settings));
  }

  /**
   * Creates the ECS client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  ecs(settings: AwsClientSettings): ECSClient {
    return new ECSClient(this.options(settings));
  }

  /**
   * Creates the KMS client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  kms(settings: AwsClientSettings): KMSClient {
    return new KMSClient(this.options(settings));
  }

  /**
   * Creates the Secrets Manager client.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  secretsManager(settings: AwsClientSettings): SecretsManagerClient {
    return new SecretsManagerClient(this.options(settings));
  }

  /**
   * Creates the S3 client. With an endpoint (the emulator) it uses path-style
   * addresses, because the emulator does not resolve one host per bucket. It
   * follows region redirects, so it also reaches the files bucket of another region.
   * @param settings Region, endpoint and credentials.
   * @returns The client.
   */
  s3(settings: AwsClientSettings): S3Client {
    return new S3Client({
      ...this.options(settings),
      forcePathStyle: settings.AWS_ENDPOINT_URL !== undefined,
      followRegionRedirects: true,
    });
  }

  private options(settings: AwsClientSettings) {
    return {
      region: settings.AWS_REGION,
      ...(settings.AWS_ENDPOINT_URL === undefined
        ? {}
        : { endpoint: settings.AWS_ENDPOINT_URL }),
    };
  }
}
