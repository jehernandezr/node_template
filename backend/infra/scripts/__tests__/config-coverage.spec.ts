import assert from 'node:assert/strict';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  ConfigCoverage,
  ConfigCoverageRun,
  ConfigSource,
  ConfigurationDocument,
  PlanOutputs,
  PlannedConfiguration,
  TerraformTestPlanner,
} from '../config-coverage.ts';
import type { CommandResult } from '../command-runner.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM = resolve(ScriptRunner.scriptsDir, '../terraform');
const FIXTURES = resolve(
  ScriptRunner.scriptsDir,
  '__tests__/utils/fixtures/config-coverage',
);

/** The output changes of a plan fixture. */
type PlanFixture = Record<
  string,
  { after: Record<string, unknown>; after_unknown: Record<string, unknown> }
>;

/** Reads a fixture of the config-coverage folder. */
class Fixture {
  /**
   * @param name File name.
   * @returns Its JSON.
   */
  static read<T>(name: string): T {
    return JSON.parse(readFileSync(join(FIXTURES, name), 'utf8'));
  }

  /**
   * The billing service plan with one output entry of one component replaced.
   * @param output component_environment_names or component_secret_names.
   * @param component Component key.
   * @param names What the plan knows of that entry; undefined leaves it unknown.
   * @returns Its output changes.
   */
  static serviceWith(
    output: string,
    component: string,
    names: unknown,
  ): PlanFixture {
    const service = Fixture.read<PlanFixture>('service-plan.json');
    if (names === undefined) {
      delete service[output].after[component];
      service[output].after_unknown[component] = true;
    } else {
      service[output].after[component] = names;
    }
    return service;
  }

  /**
   * The billing service-base plan with no source for BILLING_WEBHOOK_KEY.
   * @returns Its output changes.
   */
  static baseWithoutSecret(): PlanFixture {
    const base = Fixture.read<PlanFixture>('service-base-plan.json');
    base.fargate_secrets.after_unknown = {};
    base.one_off_task.after_unknown.secrets = {};
    base.migrate_task.after_unknown.secrets = {};
    return base;
  }
}

const MOCKED_BASE = {
  fargate_environment: {
    SERVICE_NAME: 'billing',
    DEPLOY_ENVIRONMENT: 'dev',
    AWS_REGION: 'us-east-1',
  },
  lambda_environment: {
    SERVICE_NAME: 'billing',
    DEPLOY_ENVIRONMENT: 'dev',
    SECRETS_MAP: '{"SERVICE_BASE_SECRET":"arn"}',
  },
  fargate_secrets: { SERVICE_BASE_SECRET: 'arn' },
  components: {
    api: { environment: {} },
    'worker-identity': { environment: { QUEUE_URL: 'https://queue' } },
  },
};

/** Runner that answers terraform with prepared output and records what it ran and the tests it found. */
class FakeTerraform {
  calls: string[][] = [];
  generated: string[] = [];
  status: number;
  stdout: string;

  /**
   * @param stdout What `terraform test` prints.
   * @param status Its exit code.
   */
  constructor(stdout: string, status: number = 0) {
    this.stdout = stdout;
    this.status = status;
  }

  run(command: string, args: string[]): CommandResult {
    this.calls.push([command, ...args]);
    const directory = args
      .find((arg) => arg.startsWith('-test-directory='))
      ?.slice('-test-directory='.length);
    if (directory === undefined) return { status: 0, stdout: '', stderr: '' };
    const dir = join(args[0].slice('-chdir='.length), directory);
    this.generated.push(
      ...readdirSync(dir).map((file) => readFileSync(join(dir, file), 'utf8')),
    );
    return { status: this.status, stdout: this.stdout, stderr: '' };
  }
}

/** A copy of the real environments, topology and service-base environment test that a planner can write into. */
class TerraformCopy {
  root = mkdtempSync(join(tmpdir(), 'config-coverage-'));

  constructor() {
    cpSync(join(TERRAFORM, 'topology.json'), join(this.root, 'topology.json'));
    cpSync(join(TERRAFORM, 'environments'), join(this.root, 'environments'), {
      recursive: true,
    });
    for (const stack of ['service-base', 'service']) {
      mkdirSync(join(this.root, 'stacks', stack, 'tests', 'environment'), {
        recursive: true,
      });
      writeFileSync(
        join(
          this.root,
          'stacks',
          stack,
          'tests',
          'environment',
          'x.tftest.hcl',
        ),
        'run "plans" {}\n',
      );
    }
  }

  remove() {
    rmSync(this.root, { recursive: true, force: true });
  }
}

const planLine = (outputChanges: unknown): string =>
  JSON.stringify({
    type: 'test_plan',
    test_plan: { output_changes: outputChanges },
  });

describe('PlanOutputs', () => {
  const outputs = new PlanOutputs(Fixture.read('service-base-plan.json'));

  it('lists the known keys of a map and those whose value the plan learns at apply', () => {
    assert.deepEqual(outputs.keysOf('fargate_environment'), [
      'AWS_REGION',
      'BILLING_TRIAL_DAYS',
      'DEPLOY_ENVIRONMENT',
      'SERVICE_NAME',
      'VALKEY_HOST',
    ]);
    assert.deepEqual(outputs.keysOf('one_off_task', ['secrets']), [
      'BILLING_WEBHOOK_KEY',
    ]);
    assert.equal(outputs.valueOf('components', ['api', 'runtime']), 'lambda');
  });

  it('fails on a missing output and on a map whose keys the plan does not know', () => {
    assert.throws(
      () => outputs.keysOf('ecs_services'),
      /no output ecs_services/,
    );
    assert.throws(
      () =>
        new PlanOutputs({
          fargate_secrets: { after: null, after_unknown: true },
        }).keysOf('fargate_secrets'),
      /does not know the keys of fargate_secrets/,
    );
  });
});

describe('PlannedConfiguration', () => {
  const components = new PlannedConfiguration(
    new PlanOutputs(Fixture.read('service-base-plan.json')),
    new PlanOutputs(Fixture.read('service-plan.json')),
    MOCKED_BASE,
  ).components();

  it('lists the runtime components of the service stack and the one-off and migrate tasks', () => {
    assert.deepEqual(
      [...components.keys()],
      ['api', 'migrate', 'one-off', 'worker-identity'],
    );
  });

  it('gives each variable of a function its source, with the region from Lambda and the secrets from SECRETS_MAP', () => {
    assert.deepEqual(Object.fromEntries(components.get('api')!), {
      AWS_REGION: ConfigSource.lambdaRuntime,
      BILLING_TRIAL_DAYS: ConfigSource.serviceBase,
      BILLING_WEBHOOK_KEY: ConfigSource.serviceBaseSecret,
      DEPLOY_ENVIRONMENT: ConfigSource.serviceBase,
      LOG_LEVEL: ConfigSource.service,
      NODE_ENV: ConfigSource.service,
      SECRETS_MAP: ConfigSource.serviceBase,
      SERVICE_NAME: ConfigSource.serviceBase,
      VALKEY_HOST: ConfigSource.serviceBase,
    });
  });

  it('counts as the service stack only what it adds to the mocked service-base, and the component variables as service-base', () => {
    const worker = components.get('worker-identity')!;

    assert.equal(worker.get('NODE_ENV'), ConfigSource.service);
    assert.equal(worker.get('QUEUE_URL'), ConfigSource.serviceBase);
    assert.equal(worker.get('AWS_REGION'), ConfigSource.serviceBase);
    assert.equal(
      worker.get('BILLING_WEBHOOK_KEY'),
      ConfigSource.serviceBaseSecret,
    );
  });

  it('fails when the service stack drops a service-base variable from a component', () => {
    const planned = new PlannedConfiguration(
      new PlanOutputs(Fixture.read('service-base-plan.json')),
      new PlanOutputs(
        Fixture.serviceWith('component_environment_names', 'worker-identity', [
          'AWS_REGION',
          'NODE_ENV',
          'SERVICE_NAME',
        ]),
      ),
      MOCKED_BASE,
    );

    assert.throws(
      () => planned.components(),
      /worker-identity does not receive the service-base variables DEPLOY_ENVIRONMENT, QUEUE_URL/,
    );
  });

  it('fails when the service stack drops the service-base secrets from a component', () => {
    const planned = new PlannedConfiguration(
      new PlanOutputs(Fixture.read('service-base-plan.json')),
      new PlanOutputs(
        Fixture.serviceWith('component_secret_names', 'worker-identity', []),
      ),
      MOCKED_BASE,
    );

    assert.throws(
      () => planned.components(),
      /worker-identity does not receive the service-base secrets SERVICE_BASE_SECRET/,
    );
  });

  it('fails when the plan does not know the variables a component starts with', () => {
    const planned = new PlannedConfiguration(
      new PlanOutputs(Fixture.read('service-base-plan.json')),
      new PlanOutputs(
        Fixture.serviceWith('component_environment_names', 'api', undefined),
      ),
      MOCKED_BASE,
    );

    assert.throws(
      () => planned.components(),
      /the plan does not know component_environment_names of api/,
    );
  });

  it('reads the one-off tasks from their own environment and secrets', () => {
    assert.deepEqual(Object.fromEntries(components.get('migrate')!), {
      AWS_REGION: ConfigSource.serviceBase,
      BILLING_TRIAL_DAYS: ConfigSource.serviceBase,
      BILLING_WEBHOOK_KEY: ConfigSource.serviceBaseSecret,
      SERVICE_NAME: ConfigSource.serviceBase,
    });
  });
});

describe('ConfigCoverage', () => {
  const coverage = new ConfigCoverage(Fixture.read('requirements.json'));

  it('passes when every component starts with every required variable', () => {
    const components = new PlannedConfiguration(
      new PlanOutputs(Fixture.read('service-base-plan.json')),
      new PlanOutputs(Fixture.read('service-plan.json')),
      MOCKED_BASE,
    ).components();

    assert.deepEqual(coverage.check('dev', 'billing', components), []);
  });

  it('fails a fixture plan without the source of a required variable, once per component', () => {
    const components = new PlannedConfiguration(
      new PlanOutputs(Fixture.baseWithoutSecret()),
      new PlanOutputs(Fixture.read('service-plan.json')),
      MOCKED_BASE,
    ).components();

    assert.deepEqual(coverage.check('dev', 'billing', components), [
      'dev/billing/api: BILLING_WEBHOOK_KEY is required by the configuration schema and has no source',
      'dev/billing/migrate: BILLING_WEBHOOK_KEY is required by the configuration schema and has no source',
      'dev/billing/one-off: BILLING_WEBHOOK_KEY is required by the configuration schema and has no source',
      'dev/billing/worker-identity: BILLING_WEBHOOK_KEY is required by the configuration schema and has no source',
    ]);
  });

  it('fails for a service without requirements', () => {
    assert.throws(
      () => coverage.check('dev', 'tasks', new Map()),
      /tasks has no entry in config-requirements.json/,
    );
  });
});

describe('ConfigurationDocument', () => {
  it('lists each variable with its source, the components that get it and the environments', () => {
    const coverage = new ConfigCoverage(Fixture.read('requirements.json'));
    const component = (entries: [string, string][]): Map<string, string> =>
      new Map(entries);
    const planned = new Map([
      [
        'billing',
        new Map([
          [
            'dev',
            new Map([
              [
                'api',
                component([
                  ['SERVICE_NAME', ConfigSource.serviceBase],
                  ['AWS_REGION', ConfigSource.lambdaRuntime],
                ]),
              ],
              [
                'worker',
                component([
                  ['SERVICE_NAME', ConfigSource.serviceBase],
                  ['AWS_REGION', ConfigSource.serviceBase],
                ]),
              ],
            ]),
          ],
          [
            'prod',
            new Map([
              ['api', component([['SERVICE_NAME', ConfigSource.serviceBase]])],
              [
                'worker',
                component([['SERVICE_NAME', ConfigSource.serviceBase]]),
              ],
            ]),
          ],
        ]),
      ],
    ]);

    const lines = new ConfigurationDocument()
      .render(coverage, planned)
      .split('\n');

    assert.equal(lines[0], '# Configuration');
    assert.deepEqual(lines.slice(lines.indexOf('## billing')), [
      '## billing',
      '',
      '| Variable | Requirement | Source | Components | Environments |',
      '| --- | --- | --- | --- | --- |',
      '| `AWS_REGION` | required | Lambda runtime | api | dev |',
      '| `AWS_REGION` | required | service-base | worker | dev |',
      '| `BILLING_GRACE_DAYS` | optional | schema default | - | - |',
      '| `BILLING_TRIAL_DAYS` | required | schema default | - | - |',
      '| `BILLING_WEBHOOK_KEY` | required | schema default | - | - |',
      '| `SERVICE_NAME` | required | service-base | all | dev, prod |',
      '',
    ]);
  });
});

describe('TerraformTestPlanner', () => {
  const copy = new TerraformCopy();
  after(() => copy.remove());

  it('plans the environment test with the mocked remote states and the real values, and removes the generated tests', () => {
    const terraform = new FakeTerraform(
      ['{"type":"version"}', planLine(Fixture.read('service-plan.json'))].join(
        '\n',
      ),
    );
    const planner = new TerraformTestPlanner(copy.root, 'terraform', terraform);

    const outputs = planner.plan('service', 'dev', 'billing');
    planner.plan('service', 'staging', 'billing');

    assert.deepEqual(outputs.keysOf('component_environment_names'), [
      'api',
      'worker-identity',
    ]);
    const dir = join(copy.root, 'stacks', 'service');
    assert.deepEqual(
      terraform.calls.map((call) => call.slice(0, 3)),
      [
        ['terraform', `-chdir=${dir}`, 'init'],
        ['terraform', `-chdir=${dir}`, 'test'],
        ['terraform', `-chdir=${dir}`, 'test'],
      ],
    );
    assert.deepEqual(terraform.calls[1].slice(3), [
      '-json',
      '-verbose',
      `-test-directory=${join('tests', '.config-coverage-generated')}`,
      `-var-file=${join(copy.root, 'environments', 'dev', 'common.tfvars')}`,
      `-var-file=${join(copy.root, 'environments', 'dev', 'services', 'billing', 'terraform.tfvars')}`,
    ]);
    assert.match(
      terraform.generated[0],
      /target = data\.terraform_remote_state\.service_base/,
    );
    assert.match(terraform.generated[0], /run "plans" \{\}/);
    assert.equal(
      existsSync(join(dir, 'tests', '.config-coverage-generated')),
      false,
    );
  });

  it('mocks as present the platform piece a known gap lacks', () => {
    const terraform = new FakeTerraform(
      planLine(Fixture.read('service-base-plan.json')),
    );
    const planner = new TerraformTestPlanner(copy.root, 'terraform', terraform);

    planner.plan('service-base', 'dev', 'notifications');

    assert.match(terraform.generated[0], /"ses":\{"events_topic_arn"/);
    assert.equal(
      terraform.calls[1].at(-1),
      `-var-file=${join(copy.root, 'environments', 'dev', 'services', 'notifications', 'base', 'terraform.tfvars')}`,
    );
  });

  it('fails with the errors terraform reports when the test prints no plan', () => {
    const terraform = new FakeTerraform(
      JSON.stringify({
        '@level': 'error',
        '@message': 'Error: precondition failed',
      }),
      1,
    );
    const planner = new TerraformTestPlanner(copy.root, 'terraform', terraform);

    assert.throws(
      () => planner.plan('service', 'dev', 'billing'),
      /environments\/dev\/services\/billing \(service\) did not plan: Error: precondition failed/,
    );
    assert.equal(
      existsSync(
        join(
          copy.root,
          'stacks',
          'service',
          'tests',
          '.config-coverage-generated',
        ),
      ),
      false,
    );
  });
});

/** Planner that answers every service with the billing fixtures, and fails for the services it is told to. */
class FixturePlanner {
  calls: string[] = [];
  failing: string[];

  constructor(failing: string[] = []) {
    this.failing = failing;
  }

  plan(stack: string, environment: string, service: string): PlanOutputs {
    this.calls.push(`${environment}/${service}/${stack}`);
    if (this.failing.includes(service)) throw new Error('did not plan');
    return new PlanOutputs(
      Fixture.read(
        stack === 'service' ? 'service-plan.json' : 'service-base-plan.json',
      ),
    );
  }
}

describe('ConfigCoverageRun', () => {
  const copy = new TerraformCopy();
  after(() => copy.remove());

  const requirements = (
    services: string[],
  ): {
    formatVersion: number;
    services: Record<string, Record<string, string>>;
  } => ({
    formatVersion: 1,
    services: Object.fromEntries(
      services.map((service) => [service, { SERVICE_NAME: 'required' }]),
    ),
  });

  it('plans every service of the environments with services, in promotion order', () => {
    const planner = new FixturePlanner();
    const services = readdirSync(
      join(copy.root, 'environments', 'dev', 'services'),
    ).sort();
    const run = new ConfigCoverageRun(
      copy.root,
      planner,
      new ConfigCoverage(requirements(services)),
      () => undefined,
    );

    const { failures, document } = run.run();

    assert.deepEqual(run.environments(), ['dev', 'staging', 'prod']);
    assert.deepEqual(failures, []);
    assert.equal(planner.calls[0], `dev/${services[0]}/service-base`);
    assert.equal(planner.calls.length, 3 * services.length * 2);
    for (const service of services) {
      assert.match(document, new RegExp(`^## ${service}$`, 'm'));
    }
  });

  it('records a service that does not plan or has no requirements as a failure', () => {
    const run = new ConfigCoverageRun(
      copy.root,
      new FixturePlanner(['billing']),
      new ConfigCoverage(requirements(['identity'])),
      () => undefined,
    );

    const { failures, document } = run.run();

    assert.ok(failures.includes('dev/billing: did not plan'));
    assert.ok(
      failures.some((failure) =>
        /^prod\/tasks: tasks has no entry/.test(failure),
      ),
    );
    assert.match(document, /^## identity$/m);
    assert.doesNotMatch(document, /^## billing$/m);
  });
});
