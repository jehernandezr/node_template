import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { AnalyticsError, EventBatchWriter } from '@platform/analytics';

/**
 * `EventBatchWriter` over the events bucket of the `event-analytics` Terraform module: each batch is one object, so
 * the Athena table reads few large files. A failed put leaves the batch in the recorder for the next flush.
 */
export class S3EventBatchWriter extends EventBatchWriter {
  /**
   * @param client S3 client.
   * @param bucket The events bucket.
   */
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {
    super();
  }

  override async write(key: string, body: string): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: 'application/x-ndjson',
        }),
      );
    } catch (error) {
      throw AnalyticsError.storeUnavailable((error as Error).name);
    }
  }
}
