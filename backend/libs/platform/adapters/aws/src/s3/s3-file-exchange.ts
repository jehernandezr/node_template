import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import {
  ExchangePaths,
  FileExchange,
  IntegrationError,
  type ExchangeFile,
} from '@platform/integrations';

/**
 * `FileExchange` over the S3 bucket behind an AWS Transfer Family SFTP server: the partner sees the bucket prefix as its
 * home folder, and the service reads and writes the same objects under that prefix.
 */
export class S3FileExchange extends FileExchange {
  private static readonly MISSING = new Set(['NoSuchKey', 'NotFound']);

  /**
   * @param client S3 client.
   * @param bucket Bucket of the Transfer Family server.
   * @param prefix Home folder of the partner in the bucket, without the trailing `/`.
   */
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
    private readonly prefix: string,
  ) {
    super();
  }

  override async put(path: string, bytes: Uint8Array): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.key(path),
        Body: bytes,
      }),
    );
  }

  override async list(folder: string): Promise<readonly ExchangeFile[]> {
    const prefix = `${this.prefix}/${ExchangePaths.prefix(folder)}`;
    const files: ExchangeFile[] = [];
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          Delimiter: '/',
          ContinuationToken: token,
        }),
      );
      for (const object of page.Contents ?? []) {
        if (object.Key !== undefined && object.Key !== prefix) {
          files.push({
            path: object.Key.slice(this.prefix.length + 1),
            size: object.Size ?? 0,
            modifiedAt: object.LastModified ?? new Date(0),
          });
        }
      }
      token =
        page.IsTruncated === true ? page.NextContinuationToken : undefined;
    } while (token !== undefined);
    return files.sort((a, b) => a.path.localeCompare(b.path));
  }

  override async get(path: string): Promise<Uint8Array> {
    try {
      const object = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: this.key(path) }),
      );
      return (await object.Body?.transformToByteArray()) ?? new Uint8Array();
    } catch (error) {
      throw S3FileExchange.missing(error)
        ? IntegrationError.fileNotFound(path)
        : error;
    }
  }

  override async move(from: string, to: string): Promise<void> {
    const source = this.key(from);
    try {
      await this.client.send(
        new CopyObjectCommand({
          Bucket: this.bucket,
          CopySource: `${this.bucket}/${encodeURIComponent(source).replaceAll('%2F', '/')}`,
          Key: this.key(to),
        }),
      );
    } catch (error) {
      throw S3FileExchange.missing(error)
        ? IntegrationError.fileNotFound(from)
        : error;
    }
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: source }),
    );
  }

  override async remove(path: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: this.key(path) }),
    );
  }

  private key(path: string): string {
    return `${this.prefix}/${ExchangePaths.normalize(path)}`;
  }

  private static missing(error: unknown): boolean {
    return S3FileExchange.MISSING.has((error as { name?: string }).name ?? '');
  }
}
