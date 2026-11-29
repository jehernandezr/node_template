import { ContractSnapshotLoader } from '../contract-snapshot-loader.js';
import { WorkingSourceTree } from '../working-source-tree.js';
import { ContractTrees } from './utils/contract-trees.js';
import { InMemoryFileSystem } from './utils/in-memory-file-system.js';

describe('ContractSnapshotLoader', () => {
  const loader = new ContractSnapshotLoader();

  it('reads the versions of every contract and the queues, command routes and event topics of the topology', async () => {
    const snapshot = await loader.load(
      ContractTrees.of(
        [
          {
            service: 'billing',
            events: [{ type: 'billing.invoice.paid.v1' }],
            commands: [{ type: 'billing.usage.record.v1' }],
            operations: [{ id: 'billing.plan.get.v1' }],
          },
          { service: 'tasks' },
        ],
        {
          queues: [
            {
              name: 'billing-usage',
              consumer: 'billing',
              producers: ['tasks'],
              subscriptions: [],
            },
            {
              name: 'reports-finance',
              consumer: 'reports',
              subscriptions: [
                {
                  topic: 'billing-events',
                  filterTypes: ['billing.invoice.paid.v1'],
                },
                { topic: 'tasks-events' },
              ],
            },
            {
              name: 'audit-billing',
              consumer: 'audit',
              subscriptions: [{ topic: 'billing-events', filterTypes: [] }],
            },
          ],
          routes: [
            {
              type: 'billing.invoice.paid.v1',
              target: 'billing-events',
              targetKind: 'topic',
            },
            {
              type: 'billing.usage.record.v1',
              target: 'billing-usage',
              targetKind: 'queue',
              producers: ['tasks'],
            },
            {
              type: 'billing.usage.record.v0',
              target: 'billing-usage',
              targetKind: 'queue',
            },
          ],
        },
      ),
    );

    expect(snapshot.contracts).toEqual([
      {
        service: 'billing',
        events: ['billing.invoice.paid.v1'],
        commands: ['billing.usage.record.v1'],
        operations: ['billing.plan.get.v1'],
      },
      { service: 'tasks', events: [], commands: [], operations: [] },
    ]);
    expect(snapshot.queues).toEqual([
      {
        name: 'billing-usage',
        consumer: 'billing',
        producers: ['tasks'],
        subscriptions: [],
      },
      {
        name: 'reports-finance',
        consumer: 'reports',
        producers: [],
        subscriptions: [
          { topic: 'billing-events', filterTypes: ['billing.invoice.paid.v1'] },
          { topic: 'tasks-events', filterTypes: [] },
        ],
      },
      {
        name: 'audit-billing',
        consumer: 'audit',
        producers: [],
        subscriptions: [{ topic: 'billing-events', filterTypes: [] }],
      },
    ]);
    expect([...snapshot.commandRoutes]).toEqual([
      [
        'billing.usage.record.v1',
        { queue: 'billing-usage', producers: ['tasks'] },
      ],
      ['billing.usage.record.v0', { queue: 'billing-usage', producers: null }],
    ]);
    expect([...snapshot.eventTopics]).toEqual([
      ['billing.invoice.paid.v1', 'billing-events'],
    ]);
  });

  it('reads a tree without topology or exported contracts as empty', async () => {
    const snapshot = await loader.load(
      new WorkingSourceTree(
        new InMemoryFileSystem({
          '/backend/libs/contracts/tasks/src/index.ts': '',
        }),
        '/backend',
      ),
    );

    expect(snapshot).toEqual({
      contracts: [],
      queues: [],
      commandRoutes: new Map(),
      eventTopics: new Map(),
    });
  });
});
