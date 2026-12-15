import { S3Client } from '@aws-sdk/client-s3';
import { FakeSnsClient } from './fake-sns-client.ts';

/** `S3Client` whose every call fails with an SDK-shaped error of the given name and fault. */
export class FailingS3Client extends S3Client {
  constructor(
    private readonly errorName: string,
    private readonly fault: 'client' | 'server',
  ) {
    super({ region: 'us-east-1', credentials: FakeSnsClient.CREDENTIALS });
  }

  override send = (async () => {
    await Promise.resolve();
    throw Object.assign(new Error(this.errorName), {
      name: this.errorName,
      $fault: this.fault,
    });
  }) as S3Client['send'];
}
