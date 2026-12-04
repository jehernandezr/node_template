import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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

/** The cycles whose pull request the history of the repository shows merged. */
class MergedCycles {
  /**
   * @param {string[]} subjects Subjects of the commits of the history.
   */
  constructor(subjects) {
    this.subjects = subjects;
  }

  /**
   * Reads the subjects of every commit reachable from `HEAD`.
   * @returns {MergedCycles} The merged cycles of the history.
   */
  static fromGit() {
    return new MergedCycles(
      execFileSync('git', ['log', '--format=%s', 'HEAD'], {
        cwd: ROOT,
        encoding: 'utf8',
      }).split('\n'),
    );
  }

  /**
   * Whether a commit merged the pull request of a cycle: a squash merge whose subject starts with the cycle id and
   * ends with the pull request, or a merge of its `troop/<id>` branch.
   * @param {string} cycle Cycle id, such as `C10` or `F12-21`.
   * @returns {boolean} Whether its pull request is merged.
   */
  has(cycle) {
    const id = cycle.toLowerCase();
    const squash = new RegExp(`^\\w+(\\([^)]*\\))?!?: ${id}, .*\\(#\\d+\\)$`);
    const merge = new RegExp(
      `^Merge pull request #\\d+ from \\S+/troop/${id}$`,
    );
    return this.subjects.some(
      (subject) => squash.test(subject) || merge.test(subject),
    );
  }
}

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

  it('shows no cycle "In review" whose pull request the history shows merged', () => {
    const merged = MergedCycles.fromGit();
    const plan = planStates(readFileSync(F12, 'utf8'));

    assert.deepEqual(
      [...plan]
        .filter(
          ([cycle, { status }]) => status === 'In review' && merged.has(cycle),
        )
        .map(([cycle]) => cycle),
      [],
    );
  });

  it('recognizes a squash merge and a branch merge of a cycle, and nothing else', () => {
    const merged = new MergedCycles([
      'fix(front): c10, sse idle limit, contract error codes and access classes (#69)',
      'Merge pull request #68 from owner/troop/c9',
      'docs(plan): record the result of cycle c8 and its contract backlog row',
      'feat(infra): f12-21, staging rehearsal on the emulator (#70)',
    ]);

    assert.deepEqual(
      ['C10', 'C9', 'C8', 'C1', 'F12-21', 'F12-2'].map((cycle) =>
        merged.has(cycle),
      ),
      [true, true, false, false, true, false],
    );
  });
});
