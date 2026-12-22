import { runRegionFileCopierContract } from '@platform/files/test-utils';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import { AwsErrorTranslator } from '../../aws-error-translator.ts';
import { LocalStackS3Server } from '../../__tests__/utils/servers/localstack-s3-server.ts';
import { S3FileStorage } from '../s3-file-storage.ts';
import { S3RegionFileCopier } from '../s3-region-file-copier.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('S3RegionFileCopier over LocalStack', () => {
  jest.setTimeout(180_000);
  const server = new LocalStackS3Server();
  const errors = new AwsErrorTranslator();
  const clock = new FixedClock();

  beforeAll(async () => {
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  runRegionFileCopierContract('S3RegionFileCopier', async () => {
    const home = await server.bucket();
    const away = await server.bucket();
    return {
      copier: new S3RegionFileCopier(
        server.client(),
        'home',
        new Map([
          ['home', home],
          ['co', away],
        ]),
        errors,
      ),
      home: new S3FileStorage(server.client(), home, errors, clock),
      away: new S3FileStorage(server.client(), away, errors, clock),
      awayRegion: 'co',
    };
  });
});
