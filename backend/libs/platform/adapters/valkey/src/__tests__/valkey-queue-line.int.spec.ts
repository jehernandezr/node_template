import type { Valkey } from 'iovalkey';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { runQueueLineContract } from '@platform/waiting-room/test-utils';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyQueueLine } from '../valkey-queue-line.ts';
import { ValkeyExecutors, ValkeyTestServer } from './utils/index.ts';

jest.setTimeout(60_000);

const PREFIX = 'shop';
const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('ValkeyQueueLine against a real server', () => {
  const server = new ValkeyTestServer(PREFIX);
  let client: Valkey;

  beforeAll(async () => {
    await server.start();
    client = await server.connect();
  }, 300_000);
  afterAll(() => server.stop());

  runQueueLineContract('ValkeyQueueLine', async () => {
    await server.flush();
    return new ValkeyQueueLine(
      ValkeyExecutors.over(client),
      new ValkeyKeyspace(PREFIX),
    );
  });

  it('gives the line and the visitor the time to live it was asked for', async () => {
    await server.flush();
    const line = new ValkeyQueueLine(
      ValkeyExecutors.over(client),
      new ValkeyKeyspace(PREFIX),
    );

    await line.place('short', 'ana', 60_000);

    for (const key of [
      'shop:waiting-room:{short}:line',
      'shop:waiting-room:{short}:visitor:ana',
    ]) {
      const ttl = await client.pttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(60_000);
    }
  });
});
