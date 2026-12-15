import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Clock } from '@platform/kernel';
import {
  type DownloadUrlRequest,
  FileKeys,
  FileStorage,
  FileStorageFailedError,
  type SignedUrl,
  type StoredFile,
  type StoredFileHead,
  type UploadUrlRequest,
} from '@platform/files';
import { Readable } from 'node:stream';
import type { AwsErrorTranslator } from '../aws-error-translator.ts';

/**
 * `FileStorage` on one S3 bucket. Upload links are presigned `PutObject` URLs
 * that sign `Content-Type` and `Content-Length`, so S3 rejects another type or
 * size; download links are presigned `GetObject` URLs. The bucket's KMS key and
 * policy come from the `files-bucket` Terraform module.
 */
export class S3FileStorage extends FileStorage {
  private static readonly MISSING = new Set(['NoSuchKey', 'NotFound']);

  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
    private readonly errors: AwsErrorTranslator,
    private readonly clock: Clock,
  ) {
    super();
  }

  override async put(
    key: string,
    body: Uint8Array,
    contentType: string,
  ): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      Body: body,
      ContentType: FileKeys.contentType(contentType),
    });
    await this.call('put', () => this.client.send(command));
  }

  override async get(key: string): Promise<StoredFile | null> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
    });
    const output = await this.call('get', () => this.client.send(command));
    if (output === null || !(output.Body instanceof Readable)) {
      return null;
    }
    return {
      head: {
        key,
        size: output.ContentLength ?? 0,
        contentType: output.ContentType ?? 'application/octet-stream',
      },
      body: output.Body,
    };
  }

  override async head(key: string): Promise<StoredFileHead | null> {
    const command = new HeadObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
    });
    const output = await this.call('head', () => this.client.send(command));
    return output === null
      ? null
      : {
          key,
          size: output.ContentLength ?? 0,
          contentType: output.ContentType ?? 'application/octet-stream',
        };
  }

  override async delete(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
    });
    await this.call('delete', () => this.client.send(command));
  }

  override async createUploadUrl(
    key: string,
    request: UploadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.upload(request);
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      ContentType: request.contentType,
      ContentLength: request.size,
    });
    const url = await getSignedUrl(this.client, command, {
      expiresIn: Math.floor(request.expiresInMs / 1000),
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    return {
      url,
      method: 'PUT',
      headers: {
        'content-type': request.contentType,
        'content-length': String(request.size),
      },
      expiresAt: new Date(this.clock.now().getTime() + request.expiresInMs),
    };
  }

  override async createDownloadUrl(
    key: string,
    request: DownloadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.download(request);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      ResponseContentDisposition: FileKeys.contentDisposition(
        request.downloadName,
      ),
    });
    const url = await getSignedUrl(this.client, command, {
      expiresIn: Math.floor(request.expiresInMs / 1000),
    });
    return {
      url,
      method: 'GET',
      headers: {},
      expiresAt: new Date(this.clock.now().getTime() + request.expiresInMs),
    };
  }

  private async call<T>(
    operation: string,
    send: () => Promise<T>,
  ): Promise<T | null> {
    try {
      return await send();
    } catch (error) {
      const name = (error as { name?: unknown } | null)?.name;
      if (typeof name === 'string' && S3FileStorage.MISSING.has(name)) {
        return null;
      }
      throw new FileStorageFailedError(
        operation,
        this.errors.isRetryable(error),
        error,
      );
    }
  }
}
