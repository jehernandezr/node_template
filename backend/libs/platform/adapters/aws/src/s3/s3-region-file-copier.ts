import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type _Object,
  type S3Client,
} from '@aws-sdk/client-s3';
import {
  FileStorageFailedError,
  InvalidFileRequestError,
  RegionFileCopier,
} from '@platform/files';
import type { AwsErrorTranslator } from '../aws-error-translator.ts';

/**
 * `RegionFileCopier` between the files buckets of the regions, one per region code. It lists the source prefix and the
 * target prefix once, then copies with `CopyObject` (the bytes never leave S3; objects of up to 5 GiB, the largest file
 * the platform takes) what the target lacks or holds with another size, keeping the type and asking S3 for a SHA-256
 * where the source had one. The client follows region redirects, so one client reaches every bucket.
 */
export class S3RegionFileCopier extends RegionFileCopier {
  private static readonly DELETE_BATCH = 1000;
  private static readonly SHA256 = 'SHA256';

  constructor(
    private readonly client: S3Client,
    private readonly region: string,
    private readonly buckets: ReadonlyMap<string, string>,
    private readonly errors: AwsErrorTranslator,
  ) {
    super();
  }

  override async copy(prefix: string, targetRegion: string): Promise<number> {
    const checked = RegionFileCopier.prefix(prefix);
    const source = this.bucketOf(this.region);
    const target = this.bucketOf(targetRegion);
    const present = new Map(
      (await this.list(target, checked)).map((object) => [
        object.Key,
        object.Size,
      ]),
    );
    let copied = 0;
    for (const object of await this.list(source, checked)) {
      const key = object.Key;
      if (key === undefined || present.get(key) === object.Size) {
        continue;
      }
      const command = new CopyObjectCommand({
        Bucket: target,
        Key: key,
        CopySource: `${source}/${encodeURIComponent(key).replaceAll('%2F', '/')}`,
        MetadataDirective: 'COPY',
        ...(object.ChecksumAlgorithm?.includes(S3RegionFileCopier.SHA256)
          ? { ChecksumAlgorithm: S3RegionFileCopier.SHA256 }
          : {}),
      });
      await this.call('copy', () => this.client.send(command));
      copied += 1;
    }
    return copied;
  }

  override async remove(
    prefix: string,
    region: string | null,
    keep: ReadonlySet<string> = new Set(),
  ): Promise<number> {
    const bucket = this.bucketOf(region ?? this.region);
    const keys = (await this.list(bucket, RegionFileCopier.prefix(prefix)))
      .map((object) => object.Key)
      .filter((key): key is string => key !== undefined && !keep.has(key));
    for (
      let start = 0;
      start < keys.length;
      start += S3RegionFileCopier.DELETE_BATCH
    ) {
      const command = new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: keys
            .slice(start, start + S3RegionFileCopier.DELETE_BATCH)
            .map((key) => ({ Key: key })),
          Quiet: true,
        },
      });
      await this.call('delete-many', () => this.client.send(command));
    }
    return keys.length;
  }

  private async list(bucket: string, prefix: string): Promise<_Object[]> {
    const objects: _Object[] = [];
    let token: string | undefined;
    do {
      const command = new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ...(token === undefined ? {} : { ContinuationToken: token }),
      });
      const output = await this.call('list', () => this.client.send(command));
      objects.push(...(output.Contents ?? []));
      token = output.IsTruncated ? output.NextContinuationToken : undefined;
    } while (token !== undefined);
    return objects;
  }

  private bucketOf(region: string): string {
    const bucket = this.buckets.get(region);
    if (bucket === undefined) {
      throw new InvalidFileRequestError(
        `no files bucket is known for region ${region}`,
      );
    }
    return bucket;
  }

  private async call<T>(operation: string, send: () => Promise<T>): Promise<T> {
    try {
      return await send();
    } catch (error) {
      throw new FileStorageFailedError(
        operation,
        this.errors.isRetryable(error),
        error,
      );
    }
  }
}
