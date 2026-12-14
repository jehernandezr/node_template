import { ContainerRuntime } from '@platform/kernel/test-utils';
import {
  TestMoves,
  TestTenants,
  runTenantWriteGateContract,
} from '@platform/sharding/test-utils';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyWriteGate } from '../valkey-write-gate.ts';
import { ValkeyExecutors, ValkeyTestServer } from './utils/index.ts';

const PREFIX = 'tasks';

new ContainerRuntime(process.env).describeIfAvailable(
  'tenant write gate over Valkey',
  () => {
    jest.setTimeout(120_000);
    const server = new ValkeyTestServer(PREFIX);

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    const gateOver = async (prefix: string) =>
      new ValkeyWriteGate(
        ValkeyExecutors.over(await server.connect()),
        new ValkeyKeyspace(prefix),
      );

    runTenantWriteGateContract('ValkeyWriteGate', {
      async create() {
        const gate = await gateOver(PREFIX);
        await gate.open(TestTenants.One, TestMoves.One);
        await gate.open(TestTenants.Two, TestMoves.One);
        return gate;
      },
    });

    it('lets any move take over and open a gate an earlier release closed without its move', async () => {
      const gate = await gateOver(PREFIX);
      const client = await server.connect();
      const key = `${PREFIX}:tenant-write-gate:${TestTenants.Three}`;
      await client.set(key, '1');

      await expect(gate.close(TestTenants.Three, TestMoves.One)).resolves.toBe(
        true,
      );
      await expect(gate.close(TestTenants.Three, TestMoves.Two)).resolves.toBe(
        false,
      );
      await gate.open(TestTenants.Three, TestMoves.One);
      await expect(gate.isClosed(TestTenants.Three)).resolves.toBe(false);

      await client.set(key, '1');
      await gate.open(TestTenants.Three, TestMoves.Two);
      await expect(gate.isClosed(TestTenants.Three)).resolves.toBe(false);
    });
  },
);
