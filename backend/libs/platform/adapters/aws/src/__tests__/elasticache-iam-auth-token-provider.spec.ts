import { FixedClock } from '@platform/kernel/test-utils';
import type { AwsCredentials } from '../aws-credentials.ts';
import { ElastiCacheIamAuthTokenProvider } from '../elasticache-iam-auth-token-provider.ts';
import { StaticCredentialsProvider } from './utils/doubles/static-credentials-provider.ts';

const credentials: AwsCredentials = {
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret',
};
const temporary: AwsCredentials = {
  ...credentials,
  sessionToken: 'test/session+token=',
};
const identity = {
  userId: 'node-template-dev-identity',
  cacheName: 'node-template-dev-valkey',
};
const now = new FixedClock().now();
const amzDateOf = (date: Date): string =>
  date.toISOString().replace(/[-:]|\.\d{3}/g, '');

function signatureOf(token: string): string | null {
  return new URLSearchParams(token.split('?')[1]).get('X-Amz-Signature');
}

function providerWith(
  signing: AwsCredentials,
  clock: FixedClock,
): ElastiCacheIamAuthTokenProvider {
  return new ElastiCacheIamAuthTokenProvider(
    'us-east-1',
    new StaticCredentialsProvider(signing),
    clock,
  );
}

describe('ElastiCacheIamAuthTokenProvider.sign', () => {
  const provider = providerWith(credentials, new FixedClock(now));

  it.each([
    [
      true,
      credentials,
      'e1a7ae63db985368b919ac5b45031f84b813a6eb6fc272749dbb210b57c09f23',
    ],
    [
      false,
      credentials,
      'b746b75496b97dfb3d58713bcaebe2c2263151a3c53d2e177623873805229a3b',
    ],
    [
      true,
      temporary,
      'f9d341a3ae94d9e7e6c183bdf6e3b3652dfa8e45737f0697daecb4bd16649f8f',
    ],
    [
      false,
      temporary,
      'bc11dc4bd3e515179d87407e7cc7be8a16ca72451805ec2e98e2058fbaf8ed99',
    ],
  ])(
    'matches the SDK presigner (serverless %s)',
    async (serverless, creds, expected) => {
      const token = await provider.sign(
        { ...identity, serverless },
        creds,
        now,
      );
      expect(signatureOf(token)).toBe(expected);
    },
  );

  it('is the presigned URL without the scheme, valid for 15 minutes', async () => {
    const token = await provider.sign(
      { ...identity, serverless: true },
      temporary,
      now,
    );

    expect(token).toBe(
      'node-template-dev-valkey/?Action=connect&ResourceType=ServerlessCache' +
        '&User=node-template-dev-identity&X-Amz-Algorithm=AWS4-HMAC-SHA256' +
        `&X-Amz-Credential=test-access-key%2F${amzDateOf(now).slice(0, 8)}%2Fus-east-1%2Felasticache%2Faws4_request` +
        `&X-Amz-Date=${amzDateOf(now)}&X-Amz-Expires=900` +
        '&X-Amz-Security-Token=test%2Fsession%2Btoken%3D&X-Amz-SignedHeaders=host' +
        '&X-Amz-Signature=f9d341a3ae94d9e7e6c183bdf6e3b3652dfa8e45737f0697daecb4bd16649f8f',
    );
  });
});

describe('ElastiCacheIamAuthTokenProvider.token', () => {
  it('signs with the credentials and the clock of each call', async () => {
    const clock = new FixedClock(now);
    const first = await providerWith(credentials, clock).token({
      ...identity,
      serverless: true,
    });
    clock.advance(60_000);
    const second = await providerWith(temporary, clock).token({
      ...identity,
      serverless: true,
    });

    expect(first).not.toContain('X-Amz-Security-Token');
    expect(second).toContain(`X-Amz-Date=${amzDateOf(clock.now())}`);
    expect(second).toContain('X-Amz-Security-Token=');
  });
});
