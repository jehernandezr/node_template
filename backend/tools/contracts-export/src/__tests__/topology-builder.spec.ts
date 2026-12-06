import {
  defineCommandReference,
  defineQueue,
  defineServiceContract,
  defineTopicReference,
  platformContract,
  type ServiceContract,
} from '@contracts/platform';
import { GlobalUniquenessChecker } from '../global-uniqueness-checker.ts';
import { TopologyBuilder } from '../topology-builder.ts';
import { ContractFixtures } from './utils/contract-fixtures.ts';

type Obj = Record<string, unknown>;

const builder = new TopologyBuilder(new GlobalUniquenessChecker());

describe('TopologyBuilder', () => {
  describe('build', () => {
    it('derives topics, queues, routes, producers and consumers from the contracts', () => {
      const topology = builder.build(ContractFixtures.tasksMessaging());

      expect(topology).toMatchObject({
        formatVersion: 2,
        topics: [
          {
            name: 'tasks-events',
            fifo: false,
            owner: 'tasks',
            producers: ['tasks'],
          },
        ],
        queues: [
          {
            name: 'notifications-tasks-events',
            maxAttempts: 6,
            dlq: {
              name: 'notifications-tasks-events-dlq',
              maxReceiveCount: 60,
              retentionSeconds: 1_209_600,
            },
            subscriptions: [
              { topic: 'tasks-events', filterTypes: ['tasks.task.updated.v1'] },
            ],
            consumer: 'notifications',
            producers: [],
          },
          {
            name: 'reports-commands',
            visibilityTimeoutSeconds: 300,
            retry: { maxAttempts: 3, baseMs: 2_000, maxMs: 60_000 },
            subscriptions: [],
            consumer: 'reports',
            producers: ['tasks'],
          },
        ],
        routes: [
          {
            type: 'reports.report.generate.v1',
            kind: 'command',
            target: 'reports-commands',
            targetKind: 'queue',
            owner: 'reports',
            producers: ['tasks'],
          },
          {
            type: 'tasks.task.deleted.v1',
            kind: 'event',
            target: 'tasks-events',
            targetKind: 'topic',
            owner: 'tasks',
          },
          {
            type: 'tasks.task.updated.v1',
            kind: 'event',
            target: 'tasks-events',
            targetKind: 'topic',
            owner: 'tasks',
          },
        ],
      });
    });

    it('routes the identity events to the identity topic', () => {
      const topology = builder.build(ContractFixtures.registered());

      expect(topology['topics']).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: 'identity-events',
            owner: 'identity',
          }),
        ]),
      );
      expect((topology['routes'] as Obj[]).map((r) => r['type'])).toEqual(
        expect.arrayContaining([
          'identity.session.revoked.v1',
          'identity.tokens.revoked.v1',
        ]),
      );
    });

    it('fails when a service sends a command nobody declares', () => {
      expect(() =>
        builder.build([platformContract, ContractFixtures.tasks()]),
      ).toThrow(/which no contract declares/);
    });

    it('fails when a queue subscribes to an undeclared topic', () => {
      expect(() =>
        builder.build([
          platformContract,
          ContractFixtures.reports(),
          ContractFixtures.notifications(),
        ]),
      ).toThrow(/subscribes to tasks-events/);
    });

    it('lists the sorted callees of each service with an application', () => {
      const topology = builder.build(
        ContractFixtures.registered(),
        new Map([
          ['identity', ['billing']],
          ['billing', ['identity']],
        ]),
      );

      expect(topology['callees']).toEqual({
        billing: ['identity'],
        identity: ['billing'],
      });
    });

    it.each([
      ['a service without a contract', ['tasks']],
      ['itself', ['billing']],
    ])('fails when a service calls %s', (_label, called) => {
      expect(() =>
        builder.build(
          ContractFixtures.registered(),
          new Map([['billing', called]]),
        ),
      ).toThrow(/is not another service with a contract/);
    });

    it('handles contracts with no messaging at all', () => {
      expect(builder.build([platformContract])).toMatchObject({
        topics: [],
        queues: [],
        routes: [],
      });
    });
  });

  describe('build (messaging details)', () => {
    const topology = builder.build(ContractFixtures.ordersMessaging());
    const queues = topology['queues'] as Obj[];

    it('carries the fifo flag and sorts subscriptions by topic', () => {
      const reportingQueue = queues.find(
        (q) => q['name'] === 'reporting-events',
      );

      expect(reportingQueue).toMatchObject({
        fifo: true,
        consumer: 'reporting',
        subscriptions: [
          { topic: 'audit-events', filterTypes: ['audit.entry.logged.v1'] },
          { topic: 'orders-events', filterTypes: [] },
        ],
      });
      expect(
        (topology['topics'] as Obj[]).map((t) => [t['name'], t['fifo']]),
      ).toEqual([
        ['audit-events', false],
        ['orders-events', true],
      ]);
    });

    it('merges the senders of a command into the queue producers', () => {
      expect(
        queues.find((q) => q['name'] === 'payments-commands'),
      ).toMatchObject({ producers: ['audit', 'orders'] });
    });

    it('records the senders of each command on its route, and none on an event route', () => {
      const routes = topology['routes'] as Obj[];

      expect(
        routes
          .filter((r) => r['kind'] === 'command')
          .map((r) => [r['type'], r['producers']]),
      ).toEqual([
        ['payments.payment.charge.v1', ['audit', 'orders']],
        ['payments.payment.purge.v1', []],
        ['payments.payment.refund.v1', ['audit']],
      ]);
      expect(
        routes.filter((r) => r['kind'] === 'event' && 'producers' in r),
      ).toEqual([]);
    });

    it('sorts routes by type and keeps the default retry and dead letter', () => {
      const types = (topology['routes'] as Obj[]).map((r) => r['type']);

      expect(types).toEqual([...types].sort());
      expect(
        queues.find((q) => q['name'] === 'payments-commands'),
      ).toMatchObject({
        maxAttempts: 10,
        visibilityTimeoutSeconds: 30,
        dlq: {
          name: 'payments-commands-dlq',
          maxReceiveCount: 100,
          retentionSeconds: 1_209_600,
        },
      });
    });

    it('fails when two services declare the same topic or message', () => {
      const orders = ContractFixtures.orders();

      expect(() =>
        builder.build([
          platformContract,
          orders,
          { ...orders, service: 'copy' },
        ]),
      ).toThrow(/is already declared in orders/);
    });
  });

  describe('build (references by name)', () => {
    const ledger = (events: readonly string[], sends = true): ServiceContract =>
      defineServiceContract({
        service: 'ledger',
        description: 'Ledger.',
        queues: {
          orders: defineQueue({
            name: 'ledger-orders',
            fifo: true,
            subscriptions: [
              {
                topic: defineTopicReference({
                  name: 'orders-events',
                  fifo: true,
                  events,
                  description: 'Orders.',
                }),
              },
            ],
            description: 'Orders that are settled.',
          }),
        },
        sends: sends
          ? [
              defineCommandReference({
                type: 'payments.payment.charge.v1',
                description: 'Charge.',
              }),
            ]
          : [],
      });

    const owners = [
      platformContract,
      ContractFixtures.orders(),
      ContractFixtures.payments(),
    ];

    it('resolves the topic and the sent command against their owners', () => {
      const topology = builder.build([
        ...owners,
        ledger(['orders.order.placed.v1']),
      ]);
      const queues = topology['queues'] as Obj[];

      expect(queues.find((q) => q['name'] === 'ledger-orders')).toMatchObject({
        consumer: 'ledger',
        subscriptions: [{ topic: 'orders-events', filterTypes: [] }],
      });
      expect(
        queues.find((q) => q['name'] === 'payments-commands'),
      ).toMatchObject({ producers: ['ledger', 'orders'] });
    });

    it('fails when the reference names an event the owner does not publish', () => {
      expect(() =>
        builder.build([...owners, ledger(['orders.order.cancelled.v1'])]),
      ).toThrow(/expects orders.order.cancelled.v1 on orders-events/);
    });
  });
});
