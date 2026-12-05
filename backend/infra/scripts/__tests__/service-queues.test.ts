import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { TfvarsValues } from '../tfvars-values.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const TERRAFORM = join(ROOT, 'backend/infra/terraform');
const ENVIRONMENTS = ['dev', 'staging', 'prod'];

/** The queues a service polls in one environment: the `queue` of every entry in `workers` and `consumers` of its service-base values. */
class DeployedQueues {
  static BLOCKS = ['workers', 'consumers'];
  static #VALUES = new TfvarsValues();
  queues: string[];

  constructor(file: string) {
    const values = DeployedQueues.#VALUES.read<
      Record<string, Record<string, { queue?: unknown } | null> | null>
    >(file, DeployedQueues.BLOCKS);
    this.queues = DeployedQueues.BLOCKS.flatMap((name) =>
      Object.values(values[name] ?? {}),
    )
      .map((entry) => entry?.queue)
      .filter((queue): queue is string => typeof queue === 'string');
  }
}

const topology: { queues: { name: string; consumer?: string }[] } = JSON.parse(
  readFileSync(join(TERRAFORM, 'topology.json'), 'utf8'),
);
const contractQueuesOf = (service: string): string[] =>
  topology.queues
    .filter((queue) => queue.consumer === service)
    .map((queue) => queue.name);
const consumers = [
  ...new Set(topology.queues.map((queue) => queue.consumer)),
] as string[];

describe('service queues', () => {
  it('reads the queues of workers and consumers, ignoring commented entries', () => {
    const dir = mkdtempSync(join(tmpdir(), 'service-queues-'));
    const file = join(dir, 'terraform.tfvars');
    writeFileSync(
      file,
      [
        'workers = {',
        '  a = { queue = "svc-a", max_capacity = 2 }',
        '  # b = { queue = "svc-b" }',
        '}',
        'consumers = {',
        '  c = { queue = "svc-c", handler = "lambda.consumer" }',
        '}',
      ].join('\n'),
    );
    try {
      assert.deepEqual(new DeployedQueues(file).queues, ['svc-a', 'svc-c']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  for (const environment of ENVIRONMENTS) {
    for (const service of consumers) {
      it(`polls every contract queue of ${service} in ${environment}`, () => {
        const tfvars = join(
          TERRAFORM,
          'environments',
          environment,
          'services',
          service,
          'base',
          'terraform.tfvars',
        );
        assert.ok(existsSync(tfvars), `${tfvars} is missing`);
        const deployed = new DeployedQueues(tfvars);

        const missing = contractQueuesOf(service).filter(
          (queue) => !deployed.queues.includes(queue),
        );

        assert.deepEqual(missing, [], `${service} in ${environment}`);
      });
    }

    it(`polls only queues of the contract in ${environment}`, () => {
      const services = join(TERRAFORM, 'environments', environment, 'services');
      for (const service of readdirSync(services)) {
        const deployed = new DeployedQueues(
          join(services, service, 'base', 'terraform.tfvars'),
        );
        const unknown = deployed.queues.filter(
          (queue) => !contractQueuesOf(service).includes(queue),
        );

        assert.deepEqual(unknown, [], `${service} in ${environment}`);
      }
    });
  }
});
