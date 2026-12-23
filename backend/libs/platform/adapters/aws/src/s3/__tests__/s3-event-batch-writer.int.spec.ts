import { GetObjectCommand } from '@aws-sdk/client-s3';
import { AnalyticsErrorCode, EventBatches } from '@platform/analytics';
import { AnalyticsEventSamples } from '@platform/analytics/test-utils';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { LocalStackS3Server } from '../../__tests__/utils/servers/localstack-s3-server.ts';
import { S3EventBatchWriter } from '../s3-event-batch-writer.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('S3EventBatchWriter over LocalStack', () => {
  jest.setTimeout(180_000);
  const server = new LocalStackS3Server();

  beforeAll(async () => {
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  it('stores a batch under its partition key, readable line by line', async () => {
    const bucket = await server.bucket();
    const writer = new S3EventBatchWriter(server.client(), bucket);
    const event = AnalyticsEventSamples.heartbeat('a');
    const key = EventBatches.keyOf(EventBatches.partitionOf(event), 'batch-1');

    await writer.write(key, EventBatches.encode([event]));

    const object = await server
      .client()
      .send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const body = (await object.Body?.transformToString()) ?? '';
    expect(EventBatches.decode(event.name, body)).toEqual([
      { ...event, attributes: { game: 'chess' } },
    ]);
    expect(object.ContentType).toBe('application/x-ndjson');
  });

  it('reports a bucket that does not take the batch as STORE_UNAVAILABLE', async () => {
    const writer = new S3EventBatchWriter(
      server.client(),
      'missing-events-bucket',
    );

    await expect(writer.write('events/x.ndjson', '{}\n')).rejects.toMatchObject(
      {
        code: AnalyticsErrorCode.StoreUnavailable,
      },
    );
  });
});
