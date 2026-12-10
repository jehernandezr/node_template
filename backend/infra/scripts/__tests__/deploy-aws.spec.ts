import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { CommandStubs } from './utils/command-stubs.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM_ROOT = resolve(ScriptRunner.scriptsDir, '../terraform');
const NO_CHANGES = JSON.stringify({ resource_changes: [] });

describe('deploy-aws.sh', () => {
  let stubs: CommandStubs;
  beforeEach(() => {
    stubs = new CommandStubs().on('terraform', ' show -json ', NO_CHANGES);
  });
  afterEach(() => stubs.remove());

  function run(
    args: string[],
    env: Record<string, string> = {},
  ): ReturnType<CommandStubs['run']> {
    return stubs.run('deploy-aws.sh', args, {
      ENV: 'dev',
      TF_ROOT: TERRAFORM_ROOT,
      PLAN_DIR: join(stubs.dir, 'plans'),
      ...env,
    });
  }

  for (const [target, values] of [
    [['network'], 'network'],
    [['service-base', 'identity'], 'services/identity/base'],
    [['service', 'identity'], 'services/identity'],
  ] as [string[], string][]) {
    it(`plans ${target.join(' ')} with common.tfvars before the stack values`, () => {
      const { status, log } = run(['plan', ...target]);

      assert.equal(status, 0);
      const plan = log.find((line) => line.includes(' plan '))!;
      const common = `-var-file=${TERRAFORM_ROOT}/environments/dev/common.tfvars`;
      const stack = `-var-file=${TERRAFORM_ROOT}/environments/dev/${values}/terraform.tfvars`;
      assert.ok(plan.includes(`${common} ${stack}`), plan);
    });
  }

  it('initializes service-base and service against their own states', () => {
    const base = run(['plan', 'service-base', 'identity']).log;
    const service = run(['plan', 'service', 'identity']).log;

    assert.match(
      base[0],
      new RegExp(
        `-chdir=${TERRAFORM_ROOT}/stacks/service-base init .*-backend-config=${TERRAFORM_ROOT}/environments/dev/services/identity/base/backend\\.tfvars`,
      ),
    );
    assert.match(
      service[0],
      new RegExp(
        `-chdir=${TERRAFORM_ROOT}/stacks/service init .*-backend-config=${TERRAFORM_ROOT}/environments/dev/services/identity/backend\\.tfvars`,
      ),
    );
  });

  it('saves the plan and its changes in PLAN_DIR, outside the repository', () => {
    stubs.remove();
    stubs = new CommandStubs().on(
      'terraform',
      ' show -json ',
      JSON.stringify({
        resource_changes: [
          { address: 'aws_vpc.main', change: { actions: ['update'] } },
        ],
      }),
    );

    const { status } = run(['plan', 'network']);

    assert.equal(status, 0);
    assert.ok(existsSync(join(stubs.dir, 'plans', 'network.tfplan')));
    assert.deepEqual(
      JSON.parse(
        readFileSync(join(stubs.dir, 'plans', 'network.changes.json'), 'utf8'),
      ),
      { changes: [{ address: 'aws_vpc.main', actions: ['update'] }] },
    );
    assert.ok(!existsSync(join(stubs.dir, 'plans', 'network.show.json')));
  });

  describe('preview artifact', () => {
    const SECRET = 'origin-verify-value-for-the-test';
    const SENSITIVE_PLAN = JSON.stringify({
      resource_changes: [
        {
          address: 'aws_cloudfront_distribution.this',
          change: {
            actions: ['update'],
            after: { origin: [{ custom_header: [{ value: SECRET }] }] },
          },
        },
      ],
    });

    function previewFiles() {
      const folder = join(stubs.dir, 'plans');
      return existsSync(folder)
        ? readdirSync(folder).map((name) => ({
            name,
            text: readFileSync(join(folder, name), 'utf8'),
          }))
        : [];
    }

    it('keeps only the addresses and actions of a read-only plan, never a value or the plan file', () => {
      stubs.remove();
      stubs = new CommandStubs().on(
        'terraform',
        ' show -json ',
        SENSITIVE_PLAN,
      );

      const { status } = run(['plan', 'edge'], { READ_ONLY: '1' });

      assert.equal(status, 0);
      const files = previewFiles();
      assert.deepEqual(
        files.map((file) => file.name),
        ['edge.changes.json'],
      );
      assert.deepEqual(JSON.parse(files[0].text), {
        changes: [
          { address: 'aws_cloudfront_distribution.this', actions: ['update'] },
        ],
      });
    });

    it('leaves neither a value nor a plan file after a failed step', () => {
      stubs.remove();
      stubs = new CommandStubs().on(
        'terraform',
        ' show -json ',
        `${SENSITIVE_PLAN.slice(0, -2)} not json`,
      );

      const { status } = run(['plan', 'edge'], { READ_ONLY: '1' });

      assert.notEqual(status, 0);
      const files = previewFiles();
      assert.deepEqual(
        files.filter(
          (file) => file.name.endsWith('.tfplan') || file.text.includes(SECRET),
        ),
        [],
      );
    });
  });

  it('writes the plan changes to the job summary', () => {
    const summary = stubs.write('summary.md', '');

    run(['plan', 'network'], { GITHUB_STEP_SUMMARY: summary });

    assert.equal(
      readFileSync(summary, 'utf8'),
      '### dev network\n\nNo changes.\n',
    );
  });

  it('defaults PLAN_DIR to the runner temporary folder', () => {
    const { log } = run(['plan', 'network'], {
      PLAN_DIR: '',
      RUNNER_TEMP: join(stubs.dir, 'runner'),
    });

    assert.ok(
      log.some((line) =>
        line.includes(
          `-out=${join(stubs.dir, 'runner')}/terraform-plans/dev/network.tfplan`,
        ),
      ),
    );
  });

  it('plans without the state lock when READ_ONLY is set', () => {
    const { log } = run(['plan', 'network'], { READ_ONLY: '1' });

    const plan = log.find((line) => line.includes(' plan '))!;
    assert.match(plan, / -lock=false /);
    assert.doesNotMatch(plan, /-lock-timeout/);
  });

  it('applies only the saved plan and deletes it', () => {
    run(['plan', 'network']);

    const { status, log } = run(['apply', 'network']);

    assert.equal(status, 0);
    assert.match(
      log.at(-1)!,
      new RegExp(
        `^\\+ terraform .* apply .*${join(stubs.dir, 'plans', 'network.tfplan')}$`,
      ),
    );
    assert.ok(!existsSync(join(stubs.dir, 'plans', 'network.tfplan')));
  });

  it('refuses to apply without a saved plan', () => {
    const { status, stderr } = run(['apply', 'network']);

    assert.equal(status, 1);
    assert.match(stderr, /No saved plan/);
  });

  it('refuses to apply with PREVIEW_DIR when the preview has no plan of the stack', () => {
    run(['plan', 'network']);

    const { status, stderr, log } = run(['apply', 'network'], {
      PREVIEW_DIR: join(stubs.dir, 'preview'),
    });

    assert.equal(status, 1);
    assert.match(stderr, /The preview has no plan of network/);
    assert.ok(!log.some((line) => line.startsWith('+ ')));
  });

  it('lists the shared stacks of the environment in order', () => {
    const { stdout } = run(['stacks']);

    assert.deepEqual(stdout.trim().split('\n'), [
      'global',
      'network',
      'platform',
      'data',
      'messaging',
      'edge',
    ]);
  });

  it('stops before terraform when the environment has no common.tfvars', () => {
    const { status, stderr, log } = run(['plan', 'network'], { ENV: 'qa' });

    assert.equal(status, 1);
    assert.match(stderr, /environments\/qa\/common\.tfvars does not exist/);
    assert.deepEqual(log, []);
  });
});
