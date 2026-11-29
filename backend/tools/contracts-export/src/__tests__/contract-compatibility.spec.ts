import { ContractCompatibility } from '../contract-compatibility.js';
import type {
  CommandRoute,
  ContractSnapshot,
  ContractVersions,
  TopologyQueue,
} from '../contract-snapshot.type.js';

const TASK_UPDATED = 'tasks.task.updated.v1';
const TASK_UPDATED_V2 = 'tasks.task.updated.v2';
const RECORD_USAGE = 'billing.usage.record.v1';
const RECORD_USAGE_V2 = 'billing.usage.record.v2';
const TASKS_TOPIC = 'tasks-events';
const USAGE_QUEUE_NAME = 'billing-usage';

interface SnapshotParts {
  readonly queues?: TopologyQueue[];
  readonly commandRoutes?: [string, CommandRoute][];
  readonly eventTopics?: [string, string][];
}

function snapshot(
  contracts: ContractVersions[],
  parts: SnapshotParts = {},
): ContractSnapshot {
  return {
    contracts,
    queues: parts.queues ?? [],
    commandRoutes: new Map(parts.commandRoutes ?? []),
    eventTopics: new Map(parts.eventTopics ?? []),
  };
}

function tasks(events: string[]): ContractVersions {
  return { service: 'tasks', events, commands: [], operations: [] };
}

function billing(
  commands: string[],
  operations: string[] = [],
): ContractVersions {
  return { service: 'billing', events: [], commands, operations };
}

function subscriber(filterTypes: string[]): TopologyQueue {
  return {
    name: 'reports-projections',
    consumer: 'reports',
    producers: [],
    subscriptions: [{ topic: TASKS_TOPIC, filterTypes }],
  };
}

function usageQueue(producers: string[]): TopologyQueue {
  return {
    name: USAGE_QUEUE_NAME,
    consumer: 'billing',
    producers,
    subscriptions: [],
  };
}

function route(
  producers: string[] | null,
  queue = USAGE_QUEUE_NAME,
): CommandRoute {
  return { queue, producers };
}

const USAGE_QUEUE = usageQueue(['tasks', 'reports']);

describe('ContractCompatibility', () => {
  const compatibility = new ContractCompatibility();

  it('rejects removing an event version that a queue of the base topology still consumes', () => {
    const violations = compatibility.check(
      snapshot([tasks([TASK_UPDATED])], {
        queues: [subscriber([TASK_UPDATED])],
      }),
      snapshot([tasks([TASK_UPDATED_V2])], {
        queues: [subscriber([TASK_UPDATED_V2])],
      }),
    );

    expect(violations).toEqual([
      `tasks removes event ${TASK_UPDATED}, which queue reports-projections of reports still subscribes to`,
    ]);
  });

  it('rejects removing an event version that the new topology still consumes', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED])]),
        snapshot([tasks([])], { queues: [subscriber([TASK_UPDATED])] }),
      ),
    ).toHaveLength(1);
  });

  it('accepts removing an event version once no queue consumes it', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED, TASK_UPDATED_V2])], {
          queues: [subscriber([TASK_UPDATED_V2])],
        }),
        snapshot([tasks([TASK_UPDATED_V2])], {
          queues: [subscriber([TASK_UPDATED_V2])],
        }),
      ),
    ).toEqual([]);
  });

  it('rejects removing an event version of a topic that a queue subscribes to without a filter', () => {
    const violations = compatibility.check(
      snapshot([tasks([TASK_UPDATED, TASK_UPDATED_V2])], {
        queues: [subscriber([])],
        eventTopics: [
          [TASK_UPDATED, TASKS_TOPIC],
          [TASK_UPDATED_V2, TASKS_TOPIC],
        ],
      }),
      snapshot([tasks([TASK_UPDATED_V2])], {
        queues: [subscriber([])],
        eventTopics: [[TASK_UPDATED_V2, TASKS_TOPIC]],
      }),
    );

    expect(violations).toEqual([
      `tasks removes event ${TASK_UPDATED}, which queue reports-projections of reports still subscribes to`,
    ]);
  });

  it('accepts removing an event version of another topic than the one a filterless queue reads', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED])], {
          queues: [subscriber([])],
          eventTopics: [[TASK_UPDATED, 'other-events']],
        }),
        snapshot([tasks([])], { queues: [subscriber([])] }),
      ),
    ).toEqual([]);
  });

  it('accepts a version that moves to another contract', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED])], {
          queues: [subscriber([TASK_UPDATED])],
        }),
        snapshot([tasks([]), { ...tasks([TASK_UPDATED]), service: 'work' }], {
          queues: [subscriber([TASK_UPDATED])],
        }),
      ),
    ).toEqual([]);
  });

  it('rejects removing a command that services still send, naming each once', () => {
    const violations = compatibility.check(
      snapshot([billing([RECORD_USAGE])], {
        queues: [USAGE_QUEUE],
        commandRoutes: [[RECORD_USAGE, route(['tasks', 'reports'])]],
      }),
      snapshot([billing([])], { queues: [USAGE_QUEUE] }),
    );

    expect(violations).toEqual([
      `billing removes command ${RECORD_USAGE}, which tasks, reports still send to queue billing-usage`,
    ]);
  });

  it('accepts removing a command version that no service sends while its queue carries another one', () => {
    const queue = usageQueue(['tasks']);

    expect(
      compatibility.check(
        snapshot([billing([RECORD_USAGE, RECORD_USAGE_V2])], {
          queues: [queue],
          commandRoutes: [
            [RECORD_USAGE, route([])],
            [RECORD_USAGE_V2, route(['tasks'])],
          ],
        }),
        snapshot([billing([RECORD_USAGE_V2])], {
          queues: [queue],
          commandRoutes: [[RECORD_USAGE_V2, route(['tasks'])]],
        }),
      ),
    ).toEqual([]);
  });

  it('judges a command by the producers of its queue when the topology has no per-command producers', () => {
    expect(
      compatibility.check(
        snapshot([billing([RECORD_USAGE])], {
          queues: [USAGE_QUEUE],
          commandRoutes: [[RECORD_USAGE, route(null)]],
        }),
        snapshot([billing([])], { queues: [USAGE_QUEUE] }),
      ),
    ).toEqual([
      `billing removes command ${RECORD_USAGE}, which tasks, reports still send to queue billing-usage`,
    ]);
  });

  it('accepts removing a command that no service sends any more', () => {
    const silent = usageQueue([]);

    expect(
      compatibility.check(
        snapshot([billing([RECORD_USAGE])], {
          queues: [silent],
          commandRoutes: [[RECORD_USAGE, route(null)]],
        }),
        snapshot([billing([])], { queues: [silent] }),
      ),
    ).toEqual([]);
  });

  it('finds the route of a removed command in the new topology when the base has none', () => {
    expect(
      compatibility.check(
        snapshot([billing([RECORD_USAGE])], { queues: [USAGE_QUEUE] }),
        snapshot([billing([])], {
          queues: [USAGE_QUEUE],
          commandRoutes: [[RECORD_USAGE, route(['tasks'])]],
        }),
      ),
    ).toEqual([
      `billing removes command ${RECORD_USAGE}, which tasks still send to queue billing-usage`,
    ]);
  });

  it('does not check operation versions, which the topology does not reference', () => {
    expect(
      compatibility.check(
        snapshot([billing([], ['billing.plan.get.v1'])]),
        snapshot([billing([], [])]),
      ),
    ).toEqual([]);
  });
});
