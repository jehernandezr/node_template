import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const README = join(ROOT, 'docs/plan/README.md');
const F12 = join(ROOT, 'docs/plan/f12-infra-and-deployment.md');

const STATUSES = ['Merged', 'In review', 'Pending'];

/**
 * The status word a text starts with.
 * @param {string} text A status cell or the text of a `Status.` line.
 * @returns {string} One of `STATUSES`, or the text itself when it starts with none.
 */
const statusOf = (text) =>
  STATUSES.find((status) => text.startsWith(status)) ?? text;

/**
 * The status and pull request of each F12 cycle as the F12 plan states them in its `Status.` line.
 * @param {string} text The F12 plan.
 * @returns {Map<string, { status: string, pr: string }>} Cycle id to its state.
 */
const planStates = (text) => {
  const states = new Map();
  const heading = /^#{3,4} (F12-\d+|[CD]\d+) /;
  let current;
  for (const line of text.split('\n')) {
    const match = heading.exec(line);
    if (match) {
      current = match[1];
      continue;
    }
    const status = /^- \*\*Status\.\*\* (.*)$/.exec(line);
    if (current !== undefined && status && !states.has(current)) {
      states.set(current, {
        status: statusOf(status[1]),
        pr: /#(\d+)/.exec(status[1])?.[1] ?? '',
      });
    }
  }
  return states;
};

/**
 * The F12 rows of the cycle table of the plan README.
 * @param {string} text The plan README.
 * @returns {Map<string, { status: string, pr: string }>} Cycle id to its state.
 */
const readmeStates = (text) => {
  const states = new Map();
  for (const line of text.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim());
    if (!/^(F12-\d+|[CD]\d+)$/.test(cells[1] ?? '')) {
      continue;
    }
    states.set(cells[1], {
      status: statusOf(cells[4] ?? ''),
      pr: /#(\d+)/.exec(cells[3] ?? '')?.[1] ?? '',
    });
  }
  return states;
};

describe('plan status', () => {
  it('gives every F12 cycle the same status and pull request in the README and in its plan section', () => {
    const plan = planStates(readFileSync(F12, 'utf8'));
    const readme = readmeStates(readFileSync(README, 'utf8'));

    assert.ok(plan.size > 0);
    assert.deepEqual([...readme.keys()].sort(), [...plan.keys()].sort());
    for (const [cycle, state] of plan) {
      assert.deepEqual(readme.get(cycle), state, cycle);
    }
  });
});
