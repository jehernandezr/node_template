import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const PLAN = join(ScriptRunner.scriptsDir, '..', '..', '..', 'docs', 'plan');

/** The cycles of the F12 plan, each with its status and whether it records a result. */
class PlanCycles {
  cycles: { id: string; status: string; result: boolean }[];
  /**
   * @param text The F12 plan.
   */
  constructor(text: string) {
    this.cycles = text
      .split(/^#{3,4} /m)
      .slice(1)
      .map((section) => ({
        id: section.split(' ')[0],
        status: /^- \*\*Status\.\*\* (.+)$/m.exec(section)?.[1],
        result: /^- \*\*Result \(/m.test(section),
      }))
      .filter(
        (cycle): cycle is { id: string; status: string; result: boolean } =>
          cycle.status !== undefined,
      );
  }
}

/** The status column of the cycle table of the plan README, by cycle id. */
class ReadmeCycles {
  status: Map<string, { pr: string; status: string }>;
  /**
   * @param text The plan README.
   */
  constructor(text: string) {
    this.status = new Map(
      [
        ...text.matchAll(
          /^\| (F12-\d+|[CD]\d+) +\|[^|]+\|([^|]*)\| (\w+) +\|$/gm,
        ),
      ].map(([, id, pr, status]) => [id, { pr: pr.trim(), status }]),
    );
  }
}

const plan = new PlanCycles(
  readFileSync(join(PLAN, 'f12-infra-and-deployment.md'), 'utf8'),
);
const readme = new ReadmeCycles(readFileSync(join(PLAN, 'README.md'), 'utf8'));

describe('F12 plan status', () => {
  it('reads the status of every cycle', () => {
    assert.ok(plan.cycles.length >= 30);
  });

  it('never leaves pending a cycle that records its result', () => {
    assert.deepEqual(
      plan.cycles
        .filter((cycle) => cycle.result && cycle.status.startsWith('Pending'))
        .map(({ id, status }) => `${id}: ${status}`),
      [],
    );
  });

  it('agrees with the cycle table of the plan README', () => {
    const disagreeing = plan.cycles
      .filter((cycle) => readme.status.has(cycle.id))
      .filter((cycle) => {
        const row = readme.status.get(cycle.id)!;
        const merged = /^Merged in (#\d+)\.$/.exec(cycle.status);
        return merged
          ? row.status !== 'Merged' || row.pr !== merged[1]
          : !cycle.status.startsWith(row.status);
      })
      .map(({ id, status }) => `${id}: ${status}`);

    assert.deepEqual(disagreeing, []);
  });
});
