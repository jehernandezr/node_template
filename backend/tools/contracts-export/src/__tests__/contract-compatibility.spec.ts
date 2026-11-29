import { ContractCompatibility } from '../contract-compatibility.js';
import type {
  ContractSnapshot,
  ContractVersions,
  TopologyQueue,
} from '../contract-snapshot.type.js';

const TASK_UPDATED = 'tasks.task.updated.v1';
const TASK_UPDATED_V2 = 'tasks.task.updated.v2';
const RECORD_USAGE = 'billing.usage.record.v1';

function snapshot(
  contracts: ContractVersions[],
  queues: TopologyQueue[] = [],
  commandQueues: [string, string][] = [],
): ContractSnapshot {
  return { contracts, queues, commandQueues: new Map(commandQueues) };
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
    filterTypes,
  };
}

const USAGE_QUEUE: TopologyQueue = {
  name: 'billing-usage',
  consumer: 'billing',
  producers: ['tasks', 'reports'],
  filterTypes: [],
};

describe('ContractCompatibility', () => {
  const compatibility = new ContractCompatibility();

  it('rejects removing an event version that a queue of the base topology still consumes', () => {
    const violations = compatibility.check(
      snapshot([tasks([TASK_UPDATED])], [subscriber([TASK_UPDATED])]),
      snapshot([tasks([TASK_UPDATED_V2])], [subscriber([TASK_UPDATED_V2])]),
    );

    expect(violations).toEqual([
      `tasks removes event ${TASK_UPDATED}, which queue reports-projections of reports still subscribes to`,
    ]);
  });

  it('rejects removing an event version that the new topology still consumes', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED])]),
        snapshot([tasks([])], [subscriber([TASK_UPDATED])]),
      ),
    ).toHaveLength(1);
  });

  it('accepts removing an event version once no queue consumes it', () => {
    expect(
      compatibility.check(
        snapshot(
          [tasks([TASK_UPDATED, TASK_UPDATED_V2])],
          [subscriber([TASK_UPDATED_V2])],
        ),
        snapshot([tasks([TASK_UPDATED_V2])], [subscriber([TASK_UPDATED_V2])]),
      ),
    ).toEqual([]);
  });

  it('accepts a version that moves to another contract', () => {
    expect(
      compatibility.check(
        snapshot([tasks([TASK_UPDATED])], [subscriber([TASK_UPDATED])]),
        snapshot(
          [tasks([]), { ...tasks([TASK_UPDATED]), service: 'work' }],
          [subscriber([TASK_UPDATED])],
        ),
      ),
    ).toEqual([]);
  });

  it('rejects removing a command whose queue still has producers, naming each once', () => {
    const violations = compatibility.check(
      snapshot(
        [billing([RECORD_USAGE])],
        [USAGE_QUEUE],
        [[RECORD_USAGE, 'billing-usage']],
      ),
      snapshot([billing([])], [USAGE_QUEUE]),
    );

    expect(violations).toEqual([
      `billing removes command ${RECORD_USAGE}, which tasks, reports still send to queue billing-usage`,
    ]);
  });

  it('accepts removing a command that no service sends any more', () => {
    const silent = { ...USAGE_QUEUE, producers: [] };

    expect(
      compatibility.check(
        snapshot(
          [billing([RECORD_USAGE])],
          [silent],
          [[RECORD_USAGE, 'billing-usage']],
        ),
        snapshot([billing([])], [silent]),
      ),
    ).toEqual([]);
  });

  it('finds the queue of a removed command in the new routes when the base has none', () => {
    expect(
      compatibility.check(
        snapshot([billing([RECORD_USAGE])], [USAGE_QUEUE]),
        snapshot(
          [billing([])],
          [USAGE_QUEUE],
          [[RECORD_USAGE, 'billing-usage']],
        ),
      ),
    ).toHaveLength(1);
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
