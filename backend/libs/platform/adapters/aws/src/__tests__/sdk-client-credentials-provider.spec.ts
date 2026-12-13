import { SdkClientCredentialsProvider } from '../sdk-client-credentials-provider.ts';
import { FakeSqsClient } from './utils/doubles/fake-sqs-client.ts';

describe('SdkClientCredentialsProvider', () => {
  it('resolves the credentials the SDK client signs with', async () => {
    const provider = new SdkClientCredentialsProvider(new FakeSqsClient());

    const credentials = await provider.resolve();

    expect(credentials).toMatchObject(FakeSqsClient.CREDENTIALS);
  });
});
