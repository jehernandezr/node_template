import { GetObjectRetentionCommand } from '@aws-sdk/client-s3';
import { FileKeys } from '@platform/files';
import { DurationMs } from '@platform/kernel';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import {
  FetchLinkFollower,
  runFileStorageContract,
} from '@platform/files/test-utils';
import { AwsErrorTranslator } from '../../aws-error-translator.ts';
import { LocalStackS3Server } from '../../__tests__/utils/servers/localstack-s3-server.ts';
import { S3FileStorage } from '../s3-file-storage.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('S3FileStorage over LocalStack', () => {
  jest.setTimeout(180_000);
  const server = new LocalStackS3Server();

  beforeAll(async () => {
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  async function storageOnNewBucket(): Promise<S3FileStorage> {
    return new S3FileStorage(
      server.client(),
      await server.bucket(),
      new AwsErrorTranslator(),
      new FixedClock(),
    );
  }

  runFileStorageContract('S3FileStorage', async () => ({
    storage: await storageOnNewBucket(),
    links: new FetchLinkFollower(),
  }));

  it('locks an object in compliance mode until the date it was given', async () => {
    const bucket = await server.bucket();
    const storage = new S3FileStorage(
      server.client(),
      bucket,
      new AwsErrorTranslator(),
      new FixedClock(),
    );
    const bytes = new TextEncoder().encode('evidence');
    const retainUntil = new Date(
      new FixedClock().now().getTime() + DurationMs.Day,
    );

    await storage.putLocked(
      't1/evidence.pdf',
      bytes,
      'application/pdf',
      FileKeys.sha256Of(bytes),
      retainUntil,
    );
    const retention = await server.client().send(
      new GetObjectRetentionCommand({
        Bucket: bucket,
        Key: 't1/evidence.pdf',
      }),
    );

    expect(retention.Retention).toEqual({
      Mode: 'COMPLIANCE',
      RetainUntilDate: retainUntil,
    });
  });

  it('refuses an upload of another size than the link signed', async () => {
    const storage = await storageOnNewBucket();
    const link = await storage.createUploadUrl('t1/a', {
      contentType: 'text/plain',
      size: 3,
      expiresInMs: DurationMs.Minute,
    });

    const response = await new FetchLinkFollower().follow(
      link,
      new Uint8Array([1, 2, 3, 4]),
      { 'content-length': '4' },
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
    await expect(storage.head('t1/a')).resolves.toBeNull();
  });
});
