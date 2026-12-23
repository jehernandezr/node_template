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
    const single = /^ {4}needs: ([\w-]+)\s*$/m.exec(block);
    if (single !== null) return [single[1]];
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

  it('runs the container tests as a matrix of one job per affected project', () => {
    const jobs = ci.job('test-int');
    assert.deepEqual(ci.needs('test-int').sort(), [
      'changes',
      'test-int-projects',
    ]);
    assert.match(
      jobs,
      /matrix:\s*\n\s+project: \$\{\{ fromJSON\(needs\.test-int-projects\.outputs\.projects\) \}\}/,
    );
    assert.match(jobs, /pnpm nx run "\$PROJECT:test-int:ci"/);
    assert.doesNotMatch(jobs, /--shard\b|run-many/);
    assert.match(
      ci.job('test-int-projects'),
      /nx show projects --affected --withTarget=test-int --json/,
    );
  });

  it('merges the coverage of every project in one job after them', () => {
    assert.deepEqual(ci.needs('coverage').sort(), [
      'changes',
      'test-int',
      'test-int-projects',
    ]);
    assert.match(ci.job('coverage'), /coverage-report\.mjs check/);
    assert.match(ci.job('test-int'), /coverage-report\.mjs collect/);
  });

  it('runs analysis, build, unit, front and end-to-end tests as separate jobs that wait for nothing slow', () => {
    for (const job of ['analysis', 'build', 'unit']) {
      assert.deepEqual(ci.needs(job), [], `${job} must start at once`);
    }
    for (const job of ['front', 'e2e', 'test-int-projects']) {
      assert.deepEqual(
        ci.needs(job),
        ['changes'],
        `${job} waits only for changes`,
      );
    }
    assert.match(
      ci.job('analysis'),
      /pnpm nx affected -t lint typecheck analyze format-check/,
    );
    assert.match(ci.job('build'), /pnpm nx affected -t build/);
    assert.match(ci.job('build'), /pnpm nx run generators:smoke/);
    assert.match(
      ci.job('unit'),
      /pnpm nx affected -t test --exclude='tag:lang:dart'/,
    );
    assert.match(
      ci.job('front'),
      /pnpm nx affected -t test --exclude='\*,!tag:lang:dart'/,
    );
    assert.match(ci.job('e2e'), /pnpm nx affected -t e2e/);
    assert.match(ci.job('e2e'), /INTEGRATION_TESTS: require/);
  });

  it('makes ci-ok wait for every job of the definition of done', () => {
    assert.deepEqual(ci.needs('ci-ok').sort(), [
      'analysis',
      'artifact-smoke',
      'build',
      'changes',
      'contracts',
      'coverage',
      'e2e',
      'emulator-deploy',
      'front',
      'guards',
      'prompt-evals',
      'terraform',
      'test-int',
      'test-int-projects',
      'unit',
      'web-deferred',
    ]);
  });

  it('runs the prompt evaluations against the model only when a prompt changes and the key exists', () => {
    const evals = ci.job('prompt-evals');
    assert.match(evals, /if: needs\.changes\.outputs\.prompts == 'true'/);
    assert.match(evals, /AI_EVALS: require/);
    assert.match(
      evals,
      /ANTHROPIC_API_KEY: \$\{\{ secrets\.ANTHROPIC_API_KEY \}\}/,
    );
    assert.match(evals, /if \[ -z "\$ANTHROPIC_API_KEY" \]/);
    assert.match(evals, /--testPathPatterns='\\\.eval\\\.spec\\\.ts\$'/);
  });

  it('smokes the service artifacts natively on ARM64 when their inputs change, and ci-ok waits for it', () => {
    const smoke = ci.job('artifact-smoke');
    assert.match(smoke, /runs-on: ubuntu-24\.04-arm/);
    assert.match(smoke, /if: needs\.changes\.outputs\.artifact == 'true'/);
    assert.match(
      smoke,
      /node backend\/infra\/rehearsal\/artifact-smoke-cli\.ts/,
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

  it('deploys dev on the emulator with the real pipeline natively on ARM64 when a deployed input changes, and ci-ok waits for it', () => {
    const deploy = ci.job('emulator-deploy');
    assert.match(deploy, /runs-on: ubuntu-24\.04-arm/);
    assert.match(deploy, /if: needs\.changes\.outputs\.deploy == 'true'/);
    assert.match(deploy, /uses: hashicorp\/setup-terraform@[0-9a-f]{40} /);
    assert.match(deploy, /uses: imjasonh\/setup-crane@[0-9a-f]{40} /);
    assert.match(
      deploy,
      /if: github\.event_name != 'push'\n\s+run: node backend\/infra\/rehearsal\/emulator-deploy-cli\.ts\n/,
    );
    assert.ok(ci.needs('ci-ok').includes('emulator-deploy'));
  });

  it('on main also destroys the emulator deploy, records its AWS calls and checks the deploy policy against them', () => {
    const deploy = ci.job('emulator-deploy');
    assert.match(
      deploy,
      /if: github\.event_name == 'push'\n\s+run: node backend\/infra\/rehearsal\/emulator-deploy-cli\.ts --destroy --record\n/,
    );
    assert.match(
      deploy,
      /if: github\.event_name == 'push'\n\s+working-directory: backend\/infra\/terraform\n\s+run: \|\n\s+DEPLOY_ACTIONS_RECORDED="\$HOME\/\.cache\/nt-emulator\/deploy\/dev\/recorded\.json"[^\n]*\n\s+node [^\n]*deploy-policy\.spec\.ts/,
    );
  });

  it('uploads the container logs of the emulator when its deploy fails', () => {
    const deploy = ci.job('emulator-deploy');
    assert.match(deploy, /if: failure\(\)\n\s+run: \|\n[^]*docker logs/);
    assert.match(deploy, /name: emulator-container-logs/);
  });

  it('runs the emulator deploy for the services, contracts and infrastructure, and not for docs, the front or the tooling', () => {
    const globs = filterGlobs(ci.job('changes'), 'deploy');
    const matched = (path) => globs.some((glob) => glob.matches(path));
    for (const path of [
      'backend/apps/tasks/src/main.ts',
      'backend/libs/contracts/sagas/src/contract.ts',
      'backend/libs/platform/http/src/index.ts',
      'backend/infra/terraform/stacks/service/main.tf',
      'backend/e2e/deploy-smoke/src/__tests__/deploy-smoke.e2e.spec.ts',
      'pnpm-lock.yaml',
      '.github/workflows/ci.yml',
    ]) {
      assert.ok(matched(path), `${path} must run the emulator deploy`);
    }
    for (const path of [
      'docs/decisions.md',
      'front/apps/web_shell/lib/main.dart',
      '.claude/guards/check-language.mjs',
      'backend/tools/generators/src/main.ts',
      'backend/e2e/platform-flow/src/__tests__/platform-flow.e2e.spec.ts',
    ]) {
      assert.ok(!matched(path), `${path} must not run the emulator deploy`);
    }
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
      for (const file of ['docs/ARCHITECTURE.md']) {
        assert.ok(named(file).includes(job), `${file} must require ${job}`);
      }
    }
  });
});
