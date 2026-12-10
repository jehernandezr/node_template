import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RuleChecksDocument } from '../rule-checks-document.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');

/** A checked-in baseline compared with the same file where the branch forked from `main`. */
class ForkedBaseline {
  static BASES = ['origin/main', 'main'];

  /**
   * @param {string} file Path from the repository root.
   */
  constructor(file) {
    this.file = file;
  }

  /**
   * The baseline on the branch.
   * @returns {unknown} Its parsed JSON.
   */
  current() {
    return JSON.parse(readFileSync(join(ROOT, this.file), 'utf8'));
  }

  /**
   * The baseline at the fork point, when git can find one.
   * @returns {unknown | undefined} Its parsed JSON, or `undefined` without a base or without the file there.
   */
  forked() {
    const text = this.forkedText();
    return text === undefined ? undefined : JSON.parse(text);
  }

  /**
   * The file at the fork point, when git can find one.
   * @returns {string | undefined} Its text, or `undefined` without a base or without the file there.
   */
  forkedText() {
    const fork = ForkedBaseline.forkPoint();
    if (fork === undefined) return undefined;
    try {
      return ForkedBaseline.git(['show', `${fork}:${this.file}`]);
    } catch {
      return undefined;
    }
  }

  /**
   * The files the branch moved since the fork point, so a moved file keeps its baseline entry.
   * @returns {Map<string, string>} The path before the move of each moved file, keyed by its path now.
   */
  renames() {
    const fork = ForkedBaseline.forkPoint();
    if (fork === undefined) return new Map();
    return new Map(
      ForkedBaseline.git(['diff', '-M', '--name-status', fork, 'HEAD'])
        .split('\n')
        .map((line) => line.split('\t'))
        .filter(([status]) => status?.startsWith('R'))
        .map(([, from, to]) => [to, from]),
    );
  }

  /**
   * The commit where the branch forked from `main`.
   * @returns {string | undefined} Its hash, or `undefined` when git finds no base.
   */
  static forkPoint() {
    for (const base of ForkedBaseline.BASES) {
      try {
        return ForkedBaseline.git(['merge-base', 'HEAD', base]).trim();
      } catch {
        continue;
      }
    }
    return undefined;
  }

  static git(args) {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    });
  }
}

describe('baselines only go down against the fork point', () => {
  it('never raises a count of the language baseline or adds a file to it', (t) => {
    const baseline = new ForkedBaseline(
      '.claude/guards/language-baseline.json',
    );
    const forked = baseline.forked();
    if (forked === undefined) return t.skip('no fork point with a baseline');
    const raised = Object.entries(baseline.current())
      .filter(([file, count]) => count > (forked[file] ?? 0))
      .map(([file, count]) => `${file}: ${count}`);
    assert.deepEqual(raised, []);
  });

  it('never raises the review only ceiling of the rule checks', (t) => {
    const ceilingAt = (text) => new RuleChecksDocument(text).ceiling();
    const document = new ForkedBaseline('docs/quality/rule-checks.md');
    const current = ceilingAt(readFileSync(join(ROOT, document.file), 'utf8'));
    const forked = document.forkedText();
    if (forked === undefined || ceilingAt(forked) === undefined) {
      return t.skip('no fork point with a ceiling');
    }
    assert.ok(
      current <= ceilingAt(forked),
      `the ceiling rose from ${ceilingAt(forked)} to ${current}`,
    );
  });

  it('never adds a file to the lint baseline of a rule the fork point has, and a moved file keeps its entry', (t) => {
    const baseline = new ForkedBaseline('backend/eslint.baseline.json');
    const forked = baseline.forked();
    if (forked === undefined) return t.skip('no fork point with a baseline');
    const renames = baseline.renames();
    const before = (file) =>
      renames.get(`backend/${file}`)?.replace(/^backend\//, '') ?? file;
    const existing = Object.entries(baseline.current()).filter(
      ([rule]) => forked[rule] !== undefined,
    );
    const added = existing.flatMap(([rule, files]) =>
      files
        .filter((file) => !(forked[rule] ?? []).includes(before(file)))
        .map((file) => `${rule}: ${file}`),
    );
    assert.deepEqual(added, []);
  });
});
