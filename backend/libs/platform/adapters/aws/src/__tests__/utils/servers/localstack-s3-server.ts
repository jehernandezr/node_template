import { CreateBucketCommand, type S3Client } from '@aws-sdk/client-s3';
import { AwsClientFactory } from '../../../aws-client-factory.ts';
import type { AwsClientSettings } from '../../../aws-client-factory.ts';
import { LocalStackContainer } from './localstack-container.ts';

/**
 * S3 on a LocalStack container of its own, with presigned URL signatures
 * checked, so a link followed with another type or size is refused as in AWS.
 */
export class LocalStackS3Server {
  private readonly container = new LocalStackContainer();
  private sdk: S3Client | undefined;
  private buckets = 0;

  /** Starts LocalStack with S3 only. */
  async start(): Promise<void> {
    await this.container.start('s3', { S3_SKIP_SIGNATURE_VALIDATION: '0' });
    this.sdk = new AwsClientFactory().s3(this.settings());
  }

  /** Stops the container and closes the client. */
  async stop(): Promise<void> {
    this.sdk?.destroy();
    await this.container.stop();
  }

  /** Region and endpoint of the container, as `AwsClientFactory` takes them. */
  settings(): Required<AwsClientSettings> {
    return this.container.settings();
  }

  /** An S3 client of the container; the server closes it. */
  client(): S3Client {
    if (this.sdk === undefined) {
      throw new Error('LocalStack is not started');
    }
    return this.sdk;
  }

  /** Creates an empty bucket with a new name, with object lock enabled as the files bucket has it, and returns the name. */
  async bucket(): Promise<string> {
    this.buckets += 1;
    const name = `files-test-${this.buckets}`;
    await this.client().send(
      new CreateBucketCommand({
        Bucket: name,
        ObjectLockEnabledForBucket: true,
      }),
    );
    return name;
  }
}
