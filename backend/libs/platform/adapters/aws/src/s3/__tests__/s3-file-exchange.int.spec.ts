import { runFileExchangeContract } from '@platform/integrations/test-utils';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { LocalStackS3Server } from '../../__tests__/utils/servers/localstack-s3-server.ts';
import { S3FileExchange } from '../s3-file-exchange.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('S3FileExchange over LocalStack', () => {
  jest.setTimeout(180_000);
  const server = new LocalStackS3Server();

  beforeAll(async () => {
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  runFileExchangeContract(
    'S3FileExchange',
    async () =>
      new S3FileExchange(
        server.client(),
        await server.bucket(),
        'partners/bank',
      ),
  );
});
