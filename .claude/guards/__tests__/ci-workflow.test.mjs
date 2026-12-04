import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const WORKFLOWS = join(ROOT, '.github/workflows');

/** The jobs of a workflow, each as the text of its block. */
class WorkflowJobs {
  /**
   * @param {string} text YAML of the workflow.
   */
  constructor(text) {
    this.jobs = new Map();
    const body = text.slice(text.indexOf('\njobs:\n'));
    let name;
    for (const line of body.split('\n').slice(2)) {
      const header = /^ {2}([\w-]+):\s*$/.exec(line);
      if (header !== null) {
        name = header[1];
        this.jobs.set(name, '');
      } else if (name !== undefined) {
        this.jobs.set(name, `${this.jobs.get(name)}${line}\n`);
      }
    }
  }

  /**
   * The block of a job.
   * @param {string} name Job id.
   * @returns {string} Its text, empty when the job is missing.
   */
  job(name) {
    return this.jobs.get(name) ?? '';
  }

  /**
   * The jobs a job waits for.
   * @param {string} name Job id.
   * @returns {string[]} The ids in its `needs`.
   */
  needs(name) {
    const block = this.job(name);
    const inline = /^ {4}needs:\s*\[([^\]]*)\]/m.exec(block);
    if (inline !== null) return inline[1].split(',').map((id) => id.trim());
    const list = /^ {4}needs:\s*\n((?: {6}- [\w-]+\n)+)/m.exec(block);
    return list === null
      ? []
      : [...list[1].matchAll(/- ([\w-]+)/g)].map((match) => match[1]);
  }
}

/** A paths-filter glob as GitHub reads it: `**` crosses folders, `*` stays inside one. */
class PathGlob {
  /**
   * @param {string} glob The pattern.
   */
  constructor(glob) {
    this.glob = glob;
    this.pattern = new RegExp(
      `^${glob
        .split('**')
        .map((part) =>
          part
            .split('*')
            .map((text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
            .join('[^/]*'),
        )
        .join('.*')}$`,
    );
  }

  /**
   * A path the pattern matches, with every wildcard replaced by a sample name.
   * @returns {string} The path.
   */
  sample() {
    return this.glob.replaceAll('**/*', 'a/b.ts').replaceAll('*', 'sample');
  }

  /**
   * Whether the pattern matches a path.
   * @param {string} path Path from the repository root.
   * @returns {boolean} True on a match.
   */
  matches(path) {
    return this.pattern.test(path);
  }
}

/**
 * The globs of one filter of the `changes` job.
 * @param {string} changes Text of the job.
 * @param {string} name Filter name.
 * @returns {PathGlob[]} Its globs.
 */
const filterGlobs = (changes, name) =>
  [
    ...(
      new RegExp(`\n {12}${name}:\n((?: {14}- .+\n)+)`).exec(changes)?.[1] ?? ''
    ).matchAll(/- '([^']+)'/g),
  ].map((match) => new PathGlob(match[1]));

describe('CI workflow', () => {
  const ci = new WorkflowJobs(readFileSync(join(WORKFLOWS, 'ci.yml'), 'utf8'));

  it('runs the container tests as a matrix of shards, one Jest run per project', () => {
    const shards = ci.job('test-int');
    assert.match(shards, /matrix:\s*\n\s+shard: \[/);
    assert.match(shards, /-t test-int -c ci/);
    assert.doesNotMatch(shards, /--shard\b/);
  });

  it('merges the coverage of every shard in one job after them', () => {
    assert.deepEqual(ci.needs('coverage').sort(), ['changes', 'test-int']);
    assert.match(ci.job('coverage'), /coverage-report\.mjs check/);
    assert.match(ci.job('test-int'), /coverage-report\.mjs collect/);
  });

  it('makes ci-ok wait for exactly the ten jobs of the definition of done', () => {
    assert.deepEqual(ci.needs('ci-ok').sort(), [
      'artifact-smoke',
      'changes',
      'contracts',
      'coverage',
      'guards',
      'local-smoke',
      'nx',
      'terraform',
      'test-int',
      'web-deferred',
    ]);
  });

  it('smokes the service artifacts natively on ARM64 when their inputs change, and ci-ok waits for it', () => {
    const smoke = ci.job('artifact-smoke');
    assert.match(smoke, /runs-on: ubuntu-24\.04-arm/);
    assert.match(smoke, /if: needs\.changes\.outputs\.artifact == 'true'/);
    assert.match(
      smoke,
      /node backend\/infra\/scripts\/artifact-smoke-cli\.mjs/,
    );
    assert.ok(ci.needs('ci-ok').includes('artifact-smoke'));
    const filter =
      /\n {12}artifact:\n((?: {14}- .+\n)+)/.exec(ci.job('changes'))?.[1] ?? '';
    for (const path of [
      'backend/**',
      '.github/workflows/**',
      'pnpm-lock.yaml',
      '.nvmrc',
      '.dockerignore',
    ]) {
      assert.ok(
        filter.includes(`'${path}'`),
        `the artifact filter must include ${path}`,
      );
    }
  });

  it('runs the deploy smoke on the local stack natively on ARM64 when the artifacts change, and ci-ok waits for it', () => {
    const smoke = ci.job('local-smoke');
    assert.match(smoke, /runs-on: ubuntu-24\.04-arm/);
    assert.match(smoke, /if: needs\.changes\.outputs\.artifact == 'true'/);
    assert.match(smoke, /run: pnpm nx run deploy-smoke:local/);
    assert.ok(ci.needs('ci-ok').includes('local-smoke'));
  });

  it('rejects a destructive migration outside MigrationPhase.Contract in the guards job, which ci-ok waits for', () => {
    assert.match(
      ci.job('guards'),
      /run: pnpm nx run migration-safety:check --skip-nx-cache/,
    );
    assert.ok(ci.needs('ci-ok').includes('guards'));
  });

  it('compares the contracts with the base of the change in the contracts job, which ci-ok waits for', () => {
    const contracts = ci.job('contracts');
    assert.match(contracts, /fetch-depth: 0/);
    assert.match(
      contracts,
      /BASE: \$\{\{ github\.event\.pull_request\.base\.sha \|\| github\.event\.before \}\}/,
    );
    assert.match(
      contracts,
      /run: pnpm nx run contracts-export:compat --base="\$BASE"/,
    );
    assert.ok(ci.needs('ci-ok').includes('contracts'));
  });

  it('never hands a shard the servers of another run', () => {
    const shared = readdirSync(WORKFLOWS)
      .filter((file) => /\.ya?ml$/.test(file))
      .filter((file) =>
        /NT_TEST_(POSTGRES|VALKEY|ROLE)/.test(
          readFileSync(join(WORKFLOWS, file), 'utf8'),
        ),
      );
    assert.deepEqual(shared, []);
  });

  it('runs the contracts job for every declared input of contracts-export:check', () => {
    const project = JSON.parse(
      readFileSync(
        join(ROOT, 'backend/tools/contracts-export/project.json'),
        'utf8',
      ),
    );
    const filter = filterGlobs(ci.job('changes'), 'contracts');
    const inputs = project.targets.check.inputs.map((input) =>
      typeof input === 'string'
        ? input
            .replace('{workspaceRoot}/', '')
            .replace('{projectRoot}', 'backend/tools/contracts-export')
        : 'pnpm-lock.yaml',
    );
    assert.ok(inputs.length > 5);
    for (const input of inputs) {
      const path = new PathGlob(input).sample();
      assert.ok(
        filter.some((glob) => glob.matches(path)),
        `the contracts filter misses ${input}`,
      );
    }
  });

  it('makes main require every job of the Security workflow, each of which runs on pull requests', () => {
    const text = readFileSync(join(WORKFLOWS, 'security.yml'), 'utf8');
    const security = new WorkflowJobs(text);
    const jobs = [...security.jobs.keys()];
    const named = (file) => {
      const line = readFileSync(join(ROOT, file), 'utf8')
        .split('\n')
        .find((item) => /`Security` workflow jobs/.test(item));
      assert.ok(line, `${file} names no Security jobs`);
      return [...line.matchAll(/`([\w-]+)`/g)].map((match) => match[1]);
    };
    assert.match(text, /^on:\n {2}pull_request:\n/m);
    assert.ok(jobs.length >= 5);
    for (const job of jobs) {
      assert.doesNotMatch(
        security.job(job),
        /^ {4}if: (?!.*pull_request)/m,
        `${job} must run on pull requests`,
      );
      for (const file of [
        'docs/plan/f12-infra-and-deployment.md',
        'docs/runbooks/deploy-and-rollback.md',
      ]) {
        assert.ok(named(file).includes(job), `${file} must require ${job}`);
      }
    }
  });
});
