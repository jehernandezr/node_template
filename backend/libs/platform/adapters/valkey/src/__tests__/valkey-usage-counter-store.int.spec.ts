import { ContainerRuntime } from '@platform/kernel/test-utils';
import { runUsageCounterStoreContract } from '@platform/metering/test-utils';
import { ValkeyUsageCounterStore } from '../metering/valkey-usage-counter-store.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyExecutors, ValkeyTestServer } from './utils/index.ts';

const PREFIX = 'tasks';

new ContainerRuntime(process.env).describeIfAvailable(
  'usage counters over Valkey',
  () => {
    jest.setTimeout(120_000);
    const server = new ValkeyTestServer(PREFIX);

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    runUsageCounterStoreContract(
      'ValkeyUsageCounterStore',
      async () =>
        new ValkeyUsageCounterStore(
          ValkeyExecutors.over(await server.connect()),
          new ValkeyKeyspace(PREFIX),
        ),
    );
  },
);
