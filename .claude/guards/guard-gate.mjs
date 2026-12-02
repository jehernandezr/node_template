import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { GuardList } from './guard-list.mjs';

export { GateStep } from './guard-list.mjs';

/**
 * Runs every guard of the repository one after another, as CI does, and reports which ones failed. The `phase-cycle`
 * workflow runs it before each review, so the reviewer never receives a branch with a red guard.
 */
export class GuardGate {
  /**
   * @param {string} root Repository root.
   * @param {string} base Branch the cycle forked from, for the affected lint.
   * @param {(step: import('./guard-list.mjs').GateStep) => { status: number | null, output: string }} [run] Runs one step.
   */
  constructor(root, base, run) {
    this.root = root;
    this.base = base;
    this.run = run ?? ((step) => this.spawn(step));
  }

  /**
   * The steps of `GuardList`, cheapest first.
   * @returns {import('./guard-list.mjs').GateStep[]} Every guard.
   */
  steps() {
    return new GuardList(this.base).steps();
  }

  /**
   * Runs every step, even after a failure, so one run lists every red guard.
   * @returns {{ passed: boolean, failed: { name: string, output: string }[] }} The outcome.
   */
  check() {
    const failed = [];
    for (const step of this.steps()) {
      const result = this.run(step);
      if (result.status !== 0) {
        failed.push({ name: step.name, output: result.output });
      }
    }
    return { passed: failed.length === 0, failed };
  }

  /**
   * Runs a step in its folder of the repository and keeps the tail of its output.
   * @param {import('./guard-list.mjs').GateStep} step Step to run.
   * @returns {{ status: number | null, output: string }} Exit code and output.
   */
  spawn(step) {
    const result = spawnSync(step.command, step.args, {
      cwd: join(this.root, step.cwd),
      encoding: 'utf8',
      env: { ...process.env, NX_DAEMON: 'false' },
      maxBuffer: 64 * 1024 * 1024,
    });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error === undefined ? '' : `${step.command} could not run: ${result.error.message}`}`;
    return {
      status: result.status,
      output: output.split('\n').slice(-60).join('\n'),
    };
  }
}
