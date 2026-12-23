import type { Valkey } from 'iovalkey';
import { runUnitLocksContract } from '@platform/holds/test-utils';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyUnitLocks } from '../valkey-unit-locks.ts';
import { ValkeyExecutors, ValkeyTestServer } from './utils/index.ts';

jest.setTimeout(60_000);

const PREFIX = 'shop';
const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('ValkeyUnitLocks against a real server', () => {
  const server = new ValkeyTestServer(PREFIX);
  let client: Valkey;

  beforeAll(async () => {
    await server.start();
    client = await server.connect();
  }, 300_000);
  afterAll(() => server.stop());

  const locks = () =>
    new ValkeyUnitLocks(
      ValkeyExecutors.over(client),
      new ValkeyKeyspace(PREFIX),
    );

  runUnitLocksContract('ValkeyUnitLocks', async () => {
    await server.flush();
    return {
      locks: locks(),
      elapse: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    };
  });

  it('keeps one key per unit with the time to live asked for', async () => {
    await server.flush();

    await locks().acquire('tenant-a:show-1', ['A1'], 'ana', 60_000);

    const key = 'shop:holds:{tenant-a:show-1}:unit:A1';
    await expect(client.get(key)).resolves.toBe('ana');
    const ttl = await client.pttl(key);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60_000);
  });
});
