import type { S3Client } from '@aws-sdk/client-s3';
import type { Clock } from '@platform/kernel';
import type { AwsErrorTranslator } from '../aws-error-translator.ts';
import { S3FileStorage } from './s3-file-storage.ts';
import { S3RegionFileCopier } from './s3-region-file-copier.ts';
import { S3TagMalwareScanner } from './s3-tag-malware-scanner.ts';

/**
 * Builds an `S3FileStorage` for a bucket the service names in its own config, on
 * the one S3 client of the process. The factory owns the client and closes it.
 */
export class S3FileStorageFactory {
  constructor(
    private readonly client: S3Client,
    private readonly errors: AwsErrorTranslator,
    private readonly clock: Clock,
  ) {}

  /**
   * The storage of one bucket.
   * @param bucket Bucket name, for example `FILES_BUCKET`.
   * @returns The storage.
   */
  forBucket(bucket: string): S3FileStorage {
    return new S3FileStorage(this.client, bucket, this.errors, this.clock);
  }

  /**
   * The malware verdicts GuardDuty tags on the objects of one bucket.
   * @param bucket Bucket name, for example `FILES_BUCKET`.
   * @returns The scanner.
   */
  malwareScannerForBucket(bucket: string): S3TagMalwareScanner {
    return new S3TagMalwareScanner(this.client, bucket, this.errors);
  }

  /**
   * The copier between the files buckets of the regions.
   * @param region Region code of this service.
   * @param buckets Files bucket of each region code, this one's included.
   * @returns The copier.
   */
  regionCopier(
    region: string,
    buckets: ReadonlyMap<string, string>,
  ): S3RegionFileCopier {
    return new S3RegionFileCopier(this.client, region, buckets, this.errors);
  }

  /** Closes the S3 client. */
  close(): void {
    this.client.destroy();
  }
}
