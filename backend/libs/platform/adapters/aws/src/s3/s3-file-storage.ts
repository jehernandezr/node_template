import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  UploadPartCommand,
  type CompletedPart,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Clock } from '@platform/kernel';
import {
  type DownloadUrlRequest,
  FileKeys,
  FileStorage,
  FileStorageFailedError,
  type PartUploadUrlRequest,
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
 * size; download links are presigned `GetObject` URLs. A multipart upload's part
 * links are presigned `UploadPart` URLs that sign `Content-Length`; completing it
 * lists the uploaded parts, so the client never returns their `ETag`s. The bucket's
 * KMS key and policy come from the `files-bucket` Terraform module.
 */
export class S3FileStorage extends FileStorage {
  private static readonly MISSING = new Set([
    'NoSuchKey',
    'NotFound',
    'NoSuchUpload',
  ]);
  private static readonly CHECKSUM_HEADER = 'x-amz-checksum-sha256';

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
    sha256?: string,
  ): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      Body: body,
      ContentType: FileKeys.contentType(contentType),
      ...(sha256 === undefined
        ? {}
        : { ChecksumSHA256: FileKeys.sha256(sha256) }),
    });
    await this.call('put', () => this.client.send(command));
  }

  override async putLocked(
    key: string,
    body: Uint8Array,
    contentType: string,
    sha256: string,
    retainUntil: Date,
  ): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      Body: body,
      ContentType: FileKeys.contentType(contentType),
      ChecksumSHA256: FileKeys.sha256(sha256),
      ObjectLockMode: 'COMPLIANCE',
      ObjectLockRetainUntilDate: retainUntil,
    });
    await this.call('put', () => this.client.send(command));
  }

  override async get(key: string): Promise<StoredFile | null> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      ChecksumMode: 'ENABLED',
    });
    const output = await this.call('get', () => this.client.send(command));
    if (output === null || !(output.Body instanceof Readable)) {
      return null;
    }
    return { head: S3FileStorage.headOf(key, output), body: output.Body };
  }

  override async head(key: string): Promise<StoredFileHead | null> {
    const command = new HeadObjectCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      ChecksumMode: 'ENABLED',
    });
    const output = await this.call('head', () => this.client.send(command));
    return output === null ? null : S3FileStorage.headOf(key, output);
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
      ...(request.sha256 === undefined
        ? {}
        : { ChecksumSHA256: request.sha256 }),
    });
    const signed = new Set(['content-type', 'content-length']);
    if (request.sha256 !== undefined) {
      signed.add(S3FileStorage.CHECKSUM_HEADER);
    }
    const url = await getSignedUrl(this.client, command, {
      expiresIn: Math.floor(request.expiresInMs / 1000),
      signableHeaders: signed,
      unhoistableHeaders: new Set([S3FileStorage.CHECKSUM_HEADER]),
    });
    return {
      url,
      method: 'PUT',
      headers: {
        'content-type': request.contentType,
        'content-length': String(request.size),
        ...(request.sha256 === undefined
          ? {}
          : { [S3FileStorage.CHECKSUM_HEADER]: request.sha256 }),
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

  override async startMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<string> {
    const command = new CreateMultipartUploadCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      ContentType: FileKeys.contentType(contentType),
    });
    const output = await this.call('start-multipart', () =>
      this.client.send(command),
    );
    if (output?.UploadId === undefined) {
      throw new FileStorageFailedError(
        'start-multipart',
        false,
        new Error('S3 returned no UploadId'),
      );
    }
    return output.UploadId;
  }

  override async createPartUploadUrl(
    key: string,
    request: PartUploadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.part(request);
    const command = new UploadPartCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      UploadId: request.uploadId,
      PartNumber: request.partNumber,
      ContentLength: request.size,
    });
    const url = await getSignedUrl(this.client, command, {
      expiresIn: Math.floor(request.expiresInMs / 1000),
      signableHeaders: new Set(['content-length']),
    });
    return {
      url,
      method: 'PUT',
      headers: { 'content-length': String(request.size) },
      expiresAt: new Date(this.clock.now().getTime() + request.expiresInMs),
    };
  }

  override async putPart(
    key: string,
    uploadId: string,
    partNumber: number,
    body: Uint8Array,
  ): Promise<void> {
    const command = new UploadPartCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      UploadId: FileKeys.uploadId(uploadId),
      PartNumber: partNumber,
      Body: body,
    });
    await this.call('put-part', () => this.client.send(command));
  }

  override async completeMultipartUpload(
    key: string,
    uploadId: string,
    partCount: number,
  ): Promise<boolean> {
    const parts = await this.uploadedParts(key, uploadId);
    const ordered: CompletedPart[] = [];
    for (let number = 1; number <= partCount; number += 1) {
      const part = parts?.get(number);
      if (part === undefined) {
        return false;
      }
      ordered.push({ PartNumber: number, ETag: part });
    }
    const command = new CompleteMultipartUploadCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      UploadId: uploadId,
      MultipartUpload: { Parts: ordered },
    });
    return (
      (await this.call('complete-multipart', () =>
        this.client.send(command),
      )) !== null
    );
  }

  override async abortMultipartUpload(
    key: string,
    uploadId: string,
  ): Promise<void> {
    const command = new AbortMultipartUploadCommand({
      Bucket: this.bucket,
      Key: FileKeys.key(key),
      UploadId: FileKeys.uploadId(uploadId),
    });
    await this.call('abort-multipart', () => this.client.send(command));
  }

  /** The `ETag` of each uploaded part by number, or `null` when the upload does not exist. */
  private async uploadedParts(
    key: string,
    uploadId: string,
  ): Promise<Map<number, string> | null> {
    const parts = new Map<number, string>();
    let marker: string | undefined;
    do {
      const command = new ListPartsCommand({
        Bucket: this.bucket,
        Key: FileKeys.key(key),
        UploadId: FileKeys.uploadId(uploadId),
        ...(marker === undefined ? {} : { PartNumberMarker: marker }),
      });
      const output = await this.call('list-parts', () =>
        this.client.send(command),
      );
      if (output === null) {
        return null;
      }
      for (const part of output.Parts ?? []) {
        if (part.PartNumber !== undefined && part.ETag !== undefined) {
          parts.set(part.PartNumber, part.ETag);
        }
      }
      marker = output.IsTruncated ? output.NextPartNumberMarker : undefined;
    } while (marker !== undefined);
    return parts;
  }

  private static headOf(
    key: string,
    output: {
      ContentLength?: number;
      ContentType?: string;
      ChecksumSHA256?: string;
    },
  ): StoredFileHead {
    return {
      key,
      size: output.ContentLength ?? 0,
      contentType: output.ContentType ?? 'application/octet-stream',
      ...(output.ChecksumSHA256 === undefined
        ? {}
        : { sha256: output.ChecksumSHA256 }),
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
