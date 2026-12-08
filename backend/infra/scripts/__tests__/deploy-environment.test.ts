import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { CommandStubs } from './utils/command-stubs.ts';
import type { OneOffTaskOutput } from '../one-off-task.ts';
import type { TerraformPlan } from '../plan-changes.ts';

const DIGEST = `sha256:${'a'.repeat(64)}`;
const SHA256 = 'b'.repeat(64);
const SERVICES = ['fixture-fargate', 'fixture-lambda', 'fixture-mixed'];
const CLUSTER = 'arn:aws:ecs:us-east-1:123456789012:cluster/fixture-dev';
const INBOX_QUEUE =
  'https://sqs.us-east-1.amazonaws.com/123456789012/fixture-dev-smoke-inbox';
const INBOX_DOMAIN = 'smoke-inbox.dev.example.test';

function task(role: string): OneOffTaskOutput {
  return {
    cluster_arn: CLUSTER,
    subnet_ids: ['subnet-a'],
    security_group_ids: ['sg-a'],
    task_role_arn: `arn:aws:iam::123456789012:role/${role}`,
    execution_role_arn: `arn:aws:iam::123456789012:role/${role}-execution`,
    log_group_name: `/ecs/fixture-dev/${role}`,
    cpu: 256,
    memory: 512,
    environment: { AWS_REGION: 'us-east-1' },
    secrets: {},
  };
}

function outputs(values: Record<string, unknown>): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, { value }]),
    ),
  );
}

function changes(entries: Record<string, string[]>): TerraformPlan {
  return {
    resource_changes: Object.entries(entries).map(([address, actions]) => ({
      address,
      change: { actions },
    })),
  };
}

/** A deploy of the fixture environment where fixture-mixed plays identity (signing keys and seed) and platform has the smoke inbox. */
class FixtureDeploy {
  preview: string;
  manifest: string;
  stubs: CommandStubs;
  constructor(stubs = new CommandStubs()) {
    this.stubs = stubs;
    this.manifest = this.stubs.write('manifest.json', {
      commit: 'abc1234',
      services: Object.fromEntries(
        SERVICES.map((service) => [
          service,
          { digest: DIGEST, sha256: SHA256 },
        ]),
      ),
    });
    this.preview = join(this.stubs.dir, 'preview');
  }

  withDefaults() {
    this.stubs
      .on('aws', '^s3api head-object --bucket \\S+tfstate ', '{}\n')
      .on('aws', '^sts get-caller-identity', '123456789012\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://123456789012.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object .*Metadata.sha256', `${SHA256}\n`)
      .on('aws', '^s3api head-object .*VersionId', 'v1\n')
      .on('aws', '^secretsmanager list-secret-version-ids', '0\n')
      .on('aws', '^elbv2 describe-target-health', '0\n')
      .on(
        'terraform',
        'output -json @.*services/fixture-mixed/base/',
        outputs({
          migrate_task: task('fixture-mixed-migrate'),
          one_off_task: task('fixture-mixed-one-off'),
          seed_task: task('fixture-mixed-one-off'),
          signing_keys_task: {
            ...task('fixture-mixed-one-off'),
            environment: {
              IDENTITY_SIGNING_KEYS_SECRET_ARN: 'arn:aws:secretsmanager:keys',
            },
          },
        }),
      )
      .on(
        'terraform',
        'output -json @.*/base/',
        outputs({
          migrate_task: task('migrate'),
          one_off_task: task('one-off'),
          seed_task: null,
          signing_keys_task: null,
        }),
      )
      .on(
        'terraform',
        'stacks/service output -json',
        outputs({
          ecs_services: {
            api: {
              name: 'fixture-api',
              target_group_arn: 'arn:aws:elasticloadbalancing:tg/api',
            },
          },
        }),
      )
      .on(
        'terraform',
        'stacks/edge output -json',
        outputs({ api_base_url: 'https://api.dev.example.test' }),
      )
      .on(
        'terraform',
        'stacks/platform output -json',
        outputs({
          smoke_inbox_queue_url: INBOX_QUEUE,
          smoke_email_domain: INBOX_DOMAIN,
        }),
      )
      .on('terraform', '^-chdir=\\S+ show -json', JSON.stringify(changes({})));
    return this;
  }

  writePreview(labels: string[], entries: Record<string, string[]> = {}): void {
    for (const label of labels) {
      this.stubs.write(`preview/${label}.changes.json`, {
        changes: Object.entries(entries).map(([address, actions]) => ({
          address,
          actions,
        })),
      });
    }
  }

  allLabels() {
    return [
      'global',
      'network',
      'data',
      'edge',
      ...SERVICES.flatMap((service) => [
        `services-${service}-base`,
        `services-${service}`,
      ]),
    ];
  }

  run(
    mode: string,
    env: Record<string, string | undefined> = {},
  ): ReturnType<CommandStubs['run']> {
    return this.stubs.run('deploy-environment.sh', ['dev', mode], {
      MANIFEST: this.manifest,
      ECR_PREFIX: 'fixture-dev',
      ARTIFACTS_BUCKET: 'fixture-artifacts',
      PREVIEW_DIR: this.preview,
      PLAN_DIR: join(this.stubs.dir, 'plans'),
      ARTIFACTS_DIR: join(this.stubs.dir, 'artifacts'),
      ...env,
    });
  }
}

const NOT_FOUND =
  'An error occurred (404) when calling the HeadObject operation: Not Found\n';

function stateMissing(stubs: CommandStubs, key: string): void {
  stubs.on(
    'aws',
    `^s3api head-object --bucket \\S+ --key (\\S+/)?${key}/terraform\\.tfstate `,
    NOT_FOUND,
    254,
  );
}

function indexOf(log: string[], pattern: RegExp): number {
  const index = log.findIndex((line) => pattern.test(line));
  assert.notEqual(index, -1, `no line matches ${pattern}`);
  return index;
}

function assertInOrder(log: string[], patterns: RegExp[]): void {
  let from = 0;
  for (const pattern of patterns) {
    const index = log.findIndex((line, at) => at >= from && pattern.test(line));
    assert.notEqual(index, -1, `no line matches ${pattern} after line ${from}`);
    from = index + 1;
  }
}

const APPLY = /^\+ terraform \S+ apply /;

const EMULATOR_ENDPOINT = 'http://127.0.0.1:4566';

describe('deploy-environment.sh dry run', () => {
  let deploy: FixtureDeploy;
  beforeEach(() => {
    deploy = new FixtureDeploy();
  });
  afterEach(() => deploy.stubs.remove());

  it('with empty state orders service-base, signing-keys, migrate and service, then the seed and the suite', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 0, stderr);
    assertInOrder(log, [
      /^> aws ecr describe-images/,
      /^> terraform \S+stacks\/network plan /,
      /^\+ terraform \S+stacks\/network apply /,
      /^\+ terraform \S+stacks\/edge apply /,
      /^\+ terraform \S+stacks\/service-base apply .*services-fixture-mixed-base\.tfplan/,
      /^> aws secretsmanager list-secret-version-ids/,
      /^\+ aws ecs register-task-definition --cli-input-json file:\/\/fixture-dev-fixture-mixed-signing-keys\.json/,
      /^\+ aws ecs register-task-definition --cli-input-json file:\/\/fixture-dev-fixture-mixed-migrate\.json/,
      /^\+ terraform \S+stacks\/service apply .*services-fixture-mixed\.tfplan/,
      /^> aws ecs wait services-stable --cluster \S+ --services fixture-api/,
      /^\+ aws ecs register-task-definition --cli-input-json file:\/\/fixture-dev-fixture-mixed-seed\.json/,
      /^\+ pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=https:\/\/api\.dev\.example\.test /,
    ]);
    assert.equal(
      log.filter((line) => /register-task-definition.*-signing-keys/.test(line))
        .length,
      1,
      'only the service with a signing_keys_task runs signing-keys',
    );
    assert.equal(
      log.filter((line) =>
        /register-task-definition.*-migrate\.json/.test(line),
      ).length,
      SERVICES.length,
    );
    assert.deepEqual(
      log.filter((line) => /psql|shard_instances\b/.test(line)),
      [],
      'the migrate task registers the shards: the pipeline runs no SQL of its own',
    );
  });

  it('migrates every service before its service stack and after its service-base', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { log } = deploy.run('deploy');

    for (const service of SERVICES) {
      assertInOrder(log, [
        new RegExp(
          `^\\+ terraform \\S+ apply .*services-${service}-base\\.tfplan`,
        ),
        new RegExp(`register-task-definition .*fixture-dev-${service}-migrate`),
        new RegExp(`^\\+ terraform \\S+ apply .*services-${service}\\.tfplan`),
      ]);
    }
  });

  it('runs the suite with the test inbox of the platform stack as its mailbox, and writes no secret', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 0, stderr);
    assert.equal(
      log.find((line) => /deploy-smoke:run/.test(line)),
      `+ pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=https://api.dev.example.test SMOKE_MAILBOX=ses-sqs SMOKE_INBOX_QUEUE_URL=${INBOX_QUEUE} SMOKE_EMAIL_DOMAIN=${INBOX_DOMAIN}`,
    );
    assert.equal(
      log.filter((line) => /secretsmanager (put|get)-secret-value/.test(line))
        .length,
      0,
    );
  });

  it('runs the seed but no suite when the platform stack has no smoke inbox, as in prod', () => {
    deploy.stubs.on(
      'terraform',
      'stacks/platform output -json',
      outputs({ smoke_inbox_queue_url: null, smoke_email_domain: null }),
    );
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 0, stderr);
    indexOf(log, /fixture-dev-fixture-mixed-seed\.json/);
    assert.equal(
      log.filter((line) => /deploy-smoke:run|stacks\/edge output/.test(line))
        .length,
      0,
    );
    assert.match(stderr, /has no smoke inbox: the suite does not run/);
  });

  it('skips signing-keys when the key container already has a version', () => {
    deploy.stubs.on('aws', '^secretsmanager list-secret-version-ids', '1\n');
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, log } = deploy.run('deploy');

    assert.equal(status, 0);
    assert.equal(log.filter((line) => /signing-keys/.test(line)).length, 0);
  });

  it('stops before an apply whose plan destroys an address the preview did not list', () => {
    deploy.stubs.on(
      'terraform',
      'show -json \\S+network\\.tfplan',
      JSON.stringify(changes({ 'aws_vpc.main': ['delete', 'create'] })),
    );
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 1);
    assert.match(stderr, /did not list:\n {2}aws_vpc\.main/);
    assert.equal(
      log.filter((line) => APPLY.test(line)).length,
      0,
      'nothing is applied after the unlisted replacement, and global had no change',
    );
  });

  it('applies a destroy the preview listed', () => {
    deploy.stubs.on(
      'terraform',
      'show -json \\S+network\\.tfplan',
      JSON.stringify(changes({ 'aws_vpc.main': ['delete'] })),
    );
    deploy.withDefaults().writePreview(deploy.allLabels());
    deploy.writePreview(['network'], { 'aws_vpc.main': ['delete'] });

    const { status, log } = deploy.run('deploy');

    assert.equal(status, 0);
    indexOf(log, /^\+ terraform \S+stacks\/network apply /);
  });

  it('stops on a digest mismatch before any plan or apply', () => {
    deploy.stubs.on(
      'aws',
      '^ecr describe-images --repository-name fixture-dev/fixture-lambda',
      `sha256:${'c'.repeat(64)}\n`,
    );
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 1);
    assert.match(stderr, /Digest mismatch for fixture-lambda/);
    assert.equal(log.filter((line) => /^[>+] terraform/.test(line)).length, 0);
  });

  it('applies global only when its plan changes something', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());

    const { log } = deploy.run('deploy');

    indexOf(log, /^> terraform \S+stacks\/global plan /);
    assert.equal(
      log.filter((line) => /^\+ terraform \S+stacks\/global apply/.test(line))
        .length,
      0,
    );
  });

  it('previews every stack read-only, keeps the changes and leaves no plan file', () => {
    const { status, stderr, log } = deploy.withDefaults().run('preview');

    assert.equal(status, 0, stderr);
    assert.equal(log.filter((line) => APPLY.test(line)).length, 0);
    assert.ok(
      log
        .filter((line) => / plan /.test(line) && line.startsWith('> terraform'))
        .every((line) => line.includes('-lock=false')),
    );
    const files = readdirSync(deploy.preview).sort();
    assert.deepEqual(
      files,
      deploy
        .allLabels()
        .map((label) => `${label}.changes.json`)
        .sort(),
    );
    assert.equal(
      log.filter((line) =>
        /register-task-definition|put-secret-value/.test(line),
      ).length,
      0,
    );
  });

  it('a rollback plans only the service stacks with the commit digests and skips migrate and seed', () => {
    deploy
      .withDefaults()
      .writePreview(SERVICES.map((service) => `services-${service}`));

    const { status, stderr, log } = deploy.run('rollback');

    assert.equal(status, 0, stderr);
    const planned = log
      .filter((line) => /^> terraform \S+ plan /.test(line))
      .map((line) => /stacks\/(\S+) plan/.exec(line)![1]);
    assert.deepEqual(
      planned,
      SERVICES.map(() => 'service'),
    );
    assert.equal(
      log.filter((line) =>
        /register-task-definition|put-secret-value|stacks\/service-base apply/.test(
          line,
        ),
      ).length,
      0,
    );
    const variables = readFileSync(
      join(deploy.stubs.dir, 'artifacts', 'fixture-fargate.env'),
      'utf8',
    );
    assert.match(
      variables,
      new RegExp(
        `^TF_VAR_image='123456789012\\.dkr\\.ecr\\.us-east-1\\.amazonaws\\.com/fixture-dev/fixture-fargate@${DIGEST}'$`,
        'm',
      ),
    );
    indexOf(log, /^\+ pnpm nx run deploy-smoke:run/);
  });

  it('a preview records a stack it cannot plan while a stack before it has no state yet', () => {
    stateMissing(deploy.stubs, 'global');
    deploy.stubs.on('terraform', 'stacks/network plan', '', 1);
    deploy.withDefaults();

    const preview = deploy.run('preview');

    assert.equal(preview.status, 0, preview.stderr);
    assert.deepEqual(
      JSON.parse(
        readFileSync(join(deploy.preview, 'network.changes.json'), 'utf8'),
      ),
      { changes: [], unplanned: true },
    );
  });

  it('a preview plan that fails while every stack it reads has a state fails the preview', () => {
    deploy.stubs.on('terraform', 'stacks/network plan', '', 1);
    deploy.withDefaults();

    const preview = deploy.run('preview');

    assert.equal(preview.status, 1);
    assert.match(
      preview.stderr,
      /The plan of network failed although every stack it reads has a state/,
    );
    assert.equal(
      existsSync(join(deploy.preview, 'network.changes.json')),
      false,
    );
  });

  it('a service plan may fail only while its service-base has no state', () => {
    stateMissing(deploy.stubs, 'services/fixture-lambda/base');
    deploy.stubs
      .on('terraform', 'stacks/service plan .*@\\S+fixture-lambda/', '', 1)
      .on('terraform', 'stacks/service plan .*@\\S+fixture-mixed/', '', 1);
    deploy.withDefaults();

    const preview = deploy.run('preview');

    assert.equal(preview.status, 1);
    assert.match(preview.stderr, /The plan of service fixture-mixed failed/);
    assert.deepEqual(
      JSON.parse(
        readFileSync(
          join(deploy.preview, 'services-fixture-lambda.changes.json'),
          'utf8',
        ),
      ),
      { changes: [], unplanned: true },
    );
  });

  it('lists the stacks it could not plan at the top of the job summary', () => {
    stateMissing(deploy.stubs, 'network');
    deploy.stubs.on('terraform', 'stacks/edge plan', '', 1);
    deploy.withDefaults();
    const summary = deploy.stubs.write('summary.md', '');

    const preview = deploy.run('preview', { GITHUB_STEP_SUMMARY: summary });

    assert.equal(preview.status, 0, preview.stderr);
    const text = readFileSync(summary, 'utf8');
    assert.match(text, /^## Not planned in dev\n\n.*\n\n- edge\n/);
  });

  it('a preview records a service-base that waits for data when its plan fails while data has changes', () => {
    deploy.stubs
      .on(
        'terraform',
        'show -json \\S+/data\\.tfplan',
        JSON.stringify(changes({ 'postgresql_role.app': ['create'] })),
      )
      .on(
        'terraform',
        'stacks/service-base plan .*@\\S+fixture-mixed/base/',
        '',
        1,
      );
    deploy.withDefaults();
    const summary = deploy.stubs.write('summary.md', '');

    const preview = deploy.run('preview', { GITHUB_STEP_SUMMARY: summary });

    assert.equal(preview.status, 0, preview.stderr);
    assert.deepEqual(
      JSON.parse(
        readFileSync(
          join(deploy.preview, 'services-fixture-mixed-base.changes.json'),
          'utf8',
        ),
      ),
      { changes: [], unplanned: true, waitsFor: 'data' },
    );
    assert.match(
      readFileSync(summary, 'utf8'),
      /^## Not planned in dev\n\n.*\n\n- service-base fixture-mixed: waits for data\n/,
    );
  });

  it('a preview records a service that waits for its own service-base when that service-base has changes', () => {
    deploy.stubs
      .on(
        'terraform',
        'show -json \\S+/services-fixture-lambda-base\\.tfplan',
        JSON.stringify(changes({ 'aws_iam_role.task': ['create'] })),
      )
      .on(
        'terraform',
        'stacks/service plan .*@\\S+fixture-lambda/backend',
        '',
        1,
      );
    deploy.withDefaults();

    const preview = deploy.run('preview');

    assert.equal(preview.status, 0, preview.stderr);
    assert.deepEqual(
      JSON.parse(
        readFileSync(
          join(deploy.preview, 'services-fixture-lambda.changes.json'),
          'utf8',
        ),
      ),
      {
        changes: [],
        unplanned: true,
        waitsFor: 'services-fixture-lambda-base',
      },
    );
  });

  it('a service-base plan that fails while no stack before it has changes fails the preview', () => {
    deploy.stubs.on(
      'terraform',
      'stacks/service-base plan .*@\\S+fixture-mixed/base/',
      '',
      1,
    );
    deploy.withDefaults();

    const preview = deploy.run('preview');

    assert.equal(preview.status, 1);
    assert.match(
      preview.stderr,
      /The plan of service-base fixture-mixed failed although every stack it reads has a state and no change/,
    );
    assert.equal(
      existsSync(
        join(deploy.preview, 'services-fixture-mixed-base.changes.json'),
      ),
      false,
    );
  });

  it('a deploy plans a stack that waited for data after the data apply and applies it without a destroy', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());
    deploy.stubs.write('preview/services-fixture-mixed-base.changes.json', {
      changes: [],
      unplanned: true,
      waitsFor: 'data',
    });

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 0, stderr);
    assertInOrder(log, [
      /^\+ terraform \S+stacks\/data apply /,
      /^> terraform \S+stacks\/service-base plan .*services-fixture-mixed-base\.tfplan/,
      /^\+ terraform \S+stacks\/service-base apply .*services-fixture-mixed-base\.tfplan/,
    ]);
  });

  it('a deploy stops on a destroy or replace in the plan of a stack that waited for data', () => {
    deploy.stubs.on(
      'terraform',
      'show -json \\S+services-fixture-mixed-base\\.tfplan',
      JSON.stringify(changes({ 'aws_iam_role.task': ['delete', 'create'] })),
    );
    deploy.withDefaults().writePreview(deploy.allLabels());
    deploy.stubs.write('preview/services-fixture-mixed-base.changes.json', {
      changes: [],
      unplanned: true,
      waitsFor: 'data',
    });

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 1);
    assert.match(stderr, /did not list:\n {2}aws_iam_role\.task/);
    indexOf(log, /^\+ terraform \S+stacks\/data apply /);
    assert.equal(
      log.filter((line) =>
        /^\+ terraform \S+stacks\/service-base apply .*fixture-mixed/.test(
          line,
        ),
      ).length,
      0,
    );
  });

  it('a deploy stops before a stack the preview did not plan once that stack has a state', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());
    deploy.stubs.write('preview/network.changes.json', {
      changes: [],
      unplanned: true,
    });

    const { status, stderr, log } = deploy.run('deploy');

    assert.equal(status, 1);
    assert.match(
      stderr,
      /The preview did not plan network, whose state exists now/,
    );
    assert.equal(
      log.filter((line) => /stacks\/network (plan|apply) /.test(line)).length,
      0,
    );
  });

  it('a deploy creates a stack the preview did not plan while that stack has no state, and stops on any destroy of it', () => {
    stateMissing(deploy.stubs, 'network');
    deploy.withDefaults().writePreview(deploy.allLabels());
    deploy.stubs.write('preview/network.changes.json', {
      changes: [],
      unplanned: true,
    });

    const created = deploy.run('deploy');

    assert.equal(created.status, 0, created.stderr);
    indexOf(created.log, /^\+ terraform \S+stacks\/network apply /);

    const stubs = new CommandStubs().on(
      'terraform',
      'show -json \\S+network\\.tfplan',
      JSON.stringify(changes({ 'aws_subnet.a': ['delete'] })),
    );
    stateMissing(stubs, 'network');
    const surprise = new FixtureDeploy(stubs).withDefaults();
    surprise.writePreview(surprise.allLabels());
    surprise.stubs.write('preview/network.changes.json', {
      changes: [],
      unplanned: true,
    });

    const run = surprise.run('deploy');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /did not list:\n {2}aws_subnet\.a/);
    surprise.stubs.remove();
  });

  it('a rollback preview plans only the service stacks', () => {
    const { status, log } = deploy.withDefaults().run('rollback-preview');

    assert.equal(status, 0);
    assert.deepEqual(
      readdirSync(deploy.preview).sort(),
      SERVICES.map((service) => `services-${service}.changes.json`).sort(),
    );
    assert.equal(log.filter((line) => APPLY.test(line)).length, 0);
  });

  it('leaves no saved plan behind after the applies', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());

    deploy.run('deploy');

    const plans = join(deploy.stubs.dir, 'plans');
    assert.deepEqual(
      existsSync(plans)
        ? readdirSync(plans).filter((file) => file.endsWith('.tfplan'))
        : [],
      [],
    );
  });
});

describe('deploy-environment.sh with the steps another runtime replaces', () => {
  let deploy: FixtureDeploy;
  beforeEach(() => {
    deploy = new FixtureDeploy();
  });
  afterEach(() => deploy.stubs.remove());

  it('runs the one-off tasks, the stability check and the suite through the commands it is given', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());
    const replacement = join(deploy.stubs.dir, 'bin', 'crane');

    const { status, stderr, log } = deploy.run('deploy', {
      EMULATOR_STATE_DIR: deploy.stubs.dir,
      AWS_ENDPOINT_URL: EMULATOR_ENDPOINT,
      ONE_OFF_TASK: replacement,
      SERVICE_STABLE: replacement,
      SMOKE_BASE_URL: 'http://127.0.0.1:18580',
      SMOKE_MOTO_URL: 'http://127.0.0.1:18550',
    });

    assert.equal(status, 0, stderr);
    assert.equal(
      log.find((line) => /deploy-smoke:run/.test(line)),
      `+ pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=http://127.0.0.1:18580 SMOKE_MAILBOX=moto-ses SMOKE_MOTO_URL=http://127.0.0.1:18550 SMOKE_EMAIL_DOMAIN=${INBOX_DOMAIN}`,
    );
    assertInOrder(log, [
      /^> crane \S+fixture-mixed\.migrate\.json migrate fixture-dev-fixture-mixed-migrate \S+@sha256:a+$/,
      /^\+ terraform \S+ apply .*services-fixture-mixed\.tfplan/,
      /^> crane fixture-mixed \S+fixture-mixed\.base\.json$/,
      /^> crane \S+fixture-mixed\.seed\.json seed fixture-dev-fixture-mixed-seed /,
      /^\+ pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=http:\/\/127\.0\.0\.1:18580 /,
    ]);
    assert.deepEqual(
      log.filter((line) =>
        /ecs (wait|register-task-definition|run-task)|elbv2|stacks\/edge output/.test(
          line,
        ),
      ),
      [],
    );
  });

  it('refuses each replacement outside the emulator, inside GitHub Actions and against a real endpoint, before any plan', () => {
    deploy.withDefaults().writePreview(deploy.allLabels());
    const replacement = join(deploy.stubs.dir, 'bin', 'crane');
    for (const name of [
      'ONE_OFF_TASK',
      'SERVICE_STABLE',
      'SMOKE_BASE_URL',
      'SMOKE_MOTO_URL',
    ]) {
      for (const runtime of [
        {},
        {
          EMULATOR_STATE_DIR: deploy.stubs.dir,
          AWS_ENDPOINT_URL: EMULATOR_ENDPOINT,
          GITHUB_ACTIONS: 'true',
        },
        { EMULATOR_STATE_DIR: deploy.stubs.dir },
        {
          EMULATOR_STATE_DIR: deploy.stubs.dir,
          AWS_ENDPOINT_URL: 'https://sts.us-east-1.amazonaws.com',
        },
      ]) {
        const { status, stderr, log } = deploy.run('deploy', {
          ...runtime,
          [name]: replacement,
        });

        assert.equal(status, 2, `${name} ${JSON.stringify(runtime)}`);
        assert.match(
          stderr,
          new RegExp(`${name} replaces a step of the real path`),
        );
        assert.deepEqual(
          log.filter((line) => / (plan|apply) /.test(line)),
          [],
        );
      }
    }
  });

  it('runs the replacement stability check in a rollback too', () => {
    deploy.withDefaults();
    deploy.writePreview(SERVICES.map((service) => `services-${service}`));
    const replacement = join(deploy.stubs.dir, 'bin', 'crane');

    const { status, stderr, log } = deploy.run('rollback', {
      EMULATOR_STATE_DIR: deploy.stubs.dir,
      AWS_ENDPOINT_URL: EMULATOR_ENDPOINT,
      ONE_OFF_TASK: replacement,
      SERVICE_STABLE: replacement,
    });

    assert.equal(status, 0, stderr);
    for (const service of SERVICES) {
      indexOf(
        log,
        new RegExp(`^> crane ${service} \\S+${service}\\.base\\.json$`),
      );
    }
    assert.deepEqual(
      log.filter((line) =>
        /^> crane \S+\.json (migrate|seed|signing-keys) /.test(line),
      ),
      [],
    );
  });
});
