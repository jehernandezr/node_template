import { FileStorageFailedError } from '@platform/files';
import { FixedClock } from '@platform/kernel/test-utils';
import { AwsErrorTranslator } from '../../aws-error-translator.ts';
import { FailingS3Client } from '../../__tests__/utils/index.ts';
import { S3FileStorage } from '../s3-file-storage.ts';

describe('S3FileStorage', () => {
  function storageFailingWith(
    name: string,
    fault: 'client' | 'server',
  ): S3FileStorage {
    return new S3FileStorage(
      new FailingS3Client(name, fault),
      'bucket',
      new AwsErrorTranslator(),
      new FixedClock(),
    );
  }

  it('answers null when S3 says the object does not exist', async () => {
    await expect(
      storageFailingWith('NotFound', 'client').head('t1/a'),
    ).resolves.toBeNull();
    await expect(
      storageFailingWith('NoSuchKey', 'client').get('t1/a'),
    ).resolves.toBeNull();
  });

  it('wraps other failures, retryable only when S3 or the network failed', async () => {
    await expect(
      storageFailingWith('AccessDenied', 'client').delete('t1/a'),
    ).rejects.toMatchObject({
      constructor: FileStorageFailedError,
      retryable: false,
    });
    await expect(
      storageFailingWith('SlowDown', 'server').put(
        't1/a',
        new Uint8Array(),
        'text/plain',
      ),
    ).rejects.toMatchObject({
      constructor: FileStorageFailedError,
      retryable: true,
    });
  });
});
