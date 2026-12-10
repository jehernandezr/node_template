import assert from 'node:assert/strict';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type {
  CommandOptions,
  CommandResult,
} from '../../scripts/command-runner.ts';
import { EmulatorDeploy } from '../emulator-deploy.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));

/** Answers each command by the first rule its line contains, and records every call. */
class FakeCommands {
  rules: [string, number, string?][];
  calls: { line: string; options: CommandOptions }[] = [];

  constructor(rules: [string, number, string?][] = []) {
    this.rules = rules;
  }

  run(
    command: string,
    args: string[],
    options: CommandOptions = {},
  ): CommandResult {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const rule = this.rules.find(([pattern]) => line.includes(pattern));
    return rule === undefined
      ? { status: 0, stdout: '', stderr: '' }
      : { status: rule[1], stdout: rule[2] ?? '', stderr: '' };
  }

  scripts(): string[] {
    return this.calls
      .map((call) => /backend\/infra\/scripts\/(\S+)(.*)$/.exec(call.line))
      .filter((match): match is RegExpExecArray => match !== null)
      .map((match) => `${match[1]}${match[2]}`);
  }
}

/**
 * Appends to TF_LOG_PATH what Terraform logs there: the CLI args of a run in each stack and one AWS call. A
 * deploy-aws.sh call runs one stack; deploy-environment.sh in deploy mode applies every stack but global.
 */
class LoggingCommands extends FakeCommands {
  static STACKS = [
    'network',
    'platform',
    'data',
    'messaging',
    'edge',
    'service-base',
    'service',
  ];

  override run(
    command: string,
    args: string[],
    options: CommandOptions = {},
  ): CommandResult {
    const log = options.env?.TF_LOG_PATH;
    const line = [command, ...args].join(' ');
    const single = /deploy-aws\.sh (plan|apply|destroy) (\S+)/.exec(line);
    const runs: [string, string][] = single
      ? [[single[2], single[1]]]
      : line.endsWith('deploy-environment.sh dev deploy')
        ? LoggingCommands.STACKS.map((stack) => [stack, 'apply'])
        : [];
    for (const [stack, action] of runs) {
      appendFileSync(
        log!,
        `t [INFO]  CLI args: []string{"terraform", "-chdir=/repo/stacks/${stack}", "${action}"}\n` +
          `t [DEBUG] provider: HTTP Request Sent: rpc.method="S3/${action === 'destroy' ? 'DeleteBucket' : 'CreateBucket'}"\n`,
      );
    }
    return super.run(command, args, options);
  }
}

const folders: string[] = [];
after(() =>
  folders.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
);

const deployWith = (
  commands: FakeCommands,
  options: {
    environment?: string;
    destroy?: boolean;
    record?: boolean;
    actionsFile?: string;
  } = {},
) => {
  const folder = mkdtempSync(join(tmpdir(), 'emulator-deploy-'));
  folders.push(folder);
  const workDir = join(folder, 'emulator');
  const lines: string[] = [];
  let started = 0;
  const deploy = new EmulatorDeploy({
    root: ROOT,
    environment: options.environment ?? 'dev',
    stack: {
      up: () => {
        started += 1;
      },
      hostEnvironment: () => ({
        AWS_ENDPOINT_URL: 'http://localhost.localstack.cloud:4566',
        AWS_ACCESS_KEY_ID: 'test',
        AWS_REGION: 'us-east-1',
      }),
    },
    runner: commands,
    log: (line) => lines.push(line),
    env: {
      PATH: '/usr/bin',
      AWS_PROFILE: 'admin',
      AWS_SESSION_TOKEN: 'real',
      GITHUB_ENV: '/tmp/env',
    },
    workDir,
    destroy: options.destroy ?? false,
    record: options.record,
    actionsFile: options.actionsFile,
  });
  return { deploy, lines, workDir, started: () => started };
};

const SERVICES = ['billing', 'identity', 'notifications', 'reports', 'tasks'];
const GLOBAL_OUTPUTS: [string, number, string] = [
  'read-global-outputs.sh dev',
  0,
  'ARTIFACTS_BUCKET=node-template-dev-artifacts\nECR_PREFIX=node-template-dev\n',
];

describe('EmulatorDeploy', () => {
  it('runs the steps of deploy.yml on the emulator: the global stack once, the artifacts, then preview and deploy', () => {
    const commands = new FakeCommands([
      ['s3api head-object', 254],
      GLOBAL_OUTPUTS,
      ['git rev-parse HEAD', 0, 'abc1234\n'],
      ['artifact-manifest-cli.ts merge', 0, '{"commit":"abc1234"}\n'],
    ]);
    const { deploy, workDir, started } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    assert.equal(started(), 1);
    assert.deepEqual(commands.scripts(), [
      'deploy-aws.sh plan global',
      'deploy-aws.sh apply global',
      'read-global-outputs.sh dev',
      ...SERVICES.map((service) => `publish-service.sh ${service}`),
      `artifact-manifest-cli.ts merge abc1234 ${join(workDir, 'artifacts', 'entries')}`,
      'deploy-environment.sh dev preview',
      'deploy-environment.sh dev deploy',
    ]);
    assert.equal(
      readFileSync(join(workDir, 'artifact-manifest.json'), 'utf8'),
      '{"commit":"abc1234"}\n',
    );
    const preview = commands.calls.find((call) =>
      call.line.endsWith('deploy-environment.sh dev preview'),
    )!;
    const env = preview.options.env!;
    assert.equal(env.AWS_ACCESS_KEY_ID, '000000000000');
    assert.equal(
      env.AWS_ENDPOINT_URL,
      'http://localhost.localstack.cloud:4566',
    );
    assert.equal(env.ECR_PREFIX, 'node-template-dev');
    assert.equal(env.MANIFEST, join(workDir, 'artifact-manifest.json'));
    assert.equal(env.ENV, 'dev');
    assert.equal(
      env.TF_PLUGIN_CACHE_DIR,
      join(workDir, '..', 'terraform-plugin-cache'),
    );
    for (const name of ['AWS_PROFILE', 'AWS_SESSION_TOKEN', 'GITHUB_ENV']) {
      assert.equal(env[name], undefined, name);
    }
    const publish = commands.calls.find((call) =>
      call.line.includes('publish-service.sh billing'),
    )!;
    assert.equal(publish.options.env!.GIT_SHA, 'abc1234');
    assert.equal(publish.options.env!.HTTPS_PROXY, '');
  });

  it('creates the state bucket of a new account and keeps an applied global stack', () => {
    const commands = new FakeCommands([
      ['s3api head-bucket', 254],
      GLOBAL_OUTPUTS,
    ]);
    const { deploy } = deployWith(commands, { environment: 'staging' });

    deploy.ensureStateBucket();
    deploy.applyGlobalOnce();

    const lines = commands.calls.map((call) => call.line);
    assert.ok(
      lines.includes(
        'aws s3api create-bucket --bucket node-template-staging-tfstate --region us-east-1',
      ),
    );
    assert.ok(!commands.scripts().some((line) => line.includes('global')));
    assert.equal(
      commands.calls[0].options.env!.AWS_ACCESS_KEY_ID,
      '000000000002',
    );
  });

  it('stops before any call when a tool of the scripts is missing, and destroys every stack when asked even after a failure', () => {
    const commands = new FakeCommands([['command -v crane', 1]]);
    const { deploy, lines } = deployWith(commands, { destroy: true });

    assert.equal(deploy.run(), 1);

    assert.ok(lines.some((line) => /Put crane on the PATH/.test(line)));
    assert.deepEqual(commands.scripts(), [
      ...SERVICES.flatMap((service) => [
        `deploy-aws.sh destroy service ${service}`,
        `deploy-aws.sh destroy service-base ${service}`,
      ]),
      ...['edge', 'messaging', 'data', 'platform', 'network', 'global'].map(
        (stack) => `deploy-aws.sh destroy ${stack}`,
      ),
    ]);
  });

  it('destroys a service stack with the artifacts its deploy pinned', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);
    const pinned =
      '{"s3_bucket":"dev-artifacts","s3_key":"lambda/tasks/abc.zip"}';
    mkdirSync(join(workDir, 'artifacts'), { recursive: true });
    writeFileSync(
      join(workDir, 'artifacts', 'tasks.env'),
      `TF_VAR_image='registry/tasks@sha256:1'\nTF_VAR_lambda_package='${pinned}'\n`,
    );

    deploy.destroyAll();

    const env = (stack: string, service: string) =>
      commands.calls.find((call) =>
        call.line.endsWith(`deploy-aws.sh destroy ${stack} ${service}`),
      )!.options.env!;
    assert.equal(env('service', 'tasks').TF_VAR_lambda_package, pinned);
    assert.equal(
      env('service', 'tasks').TF_VAR_image,
      'registry/tasks@sha256:1',
    );
    assert.equal(env('service-base', 'tasks').TF_VAR_lambda_package, undefined);
    assert.equal(env('service', 'billing').TF_VAR_image, undefined);
  });

  it('refuses an environment that has no emulated account', () => {
    const { deploy } = deployWith(new FakeCommands(), { environment: 'qa' });

    assert.throws(() => deploy.account(), /qa has no emulated account/);
  });

  it('records the AWS calls of every stack into deploy-actions.json after it applied and destroyed them all', () => {
    const commands = new LoggingCommands([
      ['s3api head-object', 254],
      GLOBAL_OUTPUTS,
    ]);
    const folder = mkdtempSync(join(tmpdir(), 'deploy-actions-'));
    folders.push(folder);
    const actionsFile = join(folder, 'deploy-actions.json');
    writeFileSync(
      actionsFile,
      JSON.stringify({ $comment: 'kept', recorded: {}, reviewed: { x: 1 } }),
    );
    const { deploy, workDir } = deployWith(commands, {
      destroy: true,
      record: true,
      actionsFile,
    });

    assert.equal(deploy.run(), 0);

    const env = commands.calls.find((call) =>
      call.line.endsWith('deploy-environment.sh dev deploy'),
    )!.options.env!;
    assert.equal(env.TF_LOG_CORE, 'INFO');
    assert.equal(env.TF_LOG_PROVIDER, 'DEBUG');
    assert.equal(env.TF_LOG_PATH, join(workDir, 'terraform.log'));
    const document = JSON.parse(readFileSync(actionsFile, 'utf8'));
    assert.equal(document.$comment, 'kept');
    assert.deepEqual(document.reviewed, { x: 1 });
    assert.deepEqual(Object.keys(document.recorded), [
      'data',
      'edge',
      'global',
      'messaging',
      'network',
      'platform',
      'service',
      'service-base',
    ]);
    assert.deepEqual(document.recorded.global, {
      apply: ['S3/CreateBucket'],
      destroy: ['S3/DeleteBucket'],
    });
    assert.throws(() => readFileSync(join(workDir, 'terraform.log')));
  });

  it('keeps deploy-actions.json and writes the calls to the work folder when a stack was not applied in the run', () => {
    const commands = new LoggingCommands([GLOBAL_OUTPUTS]);
    const folder = mkdtempSync(join(tmpdir(), 'deploy-actions-'));
    folders.push(folder);
    const actionsFile = join(folder, 'deploy-actions.json');
    writeFileSync(actionsFile, '{"recorded":{}}');
    const { deploy, workDir, lines } = deployWith(commands, {
      destroy: true,
      record: true,
      actionsFile,
    });

    assert.equal(deploy.run(), 0);

    assert.equal(readFileSync(actionsFile, 'utf8'), '{"recorded":{}}');
    const partial = JSON.parse(
      readFileSync(join(workDir, 'recorded.json'), 'utf8'),
    );
    assert.deepEqual(partial.recorded.global, {
      destroy: ['S3/DeleteBucket'],
    });
    assert.deepEqual(partial.recorded.data, {
      apply: ['S3/CreateBucket'],
      destroy: ['S3/DeleteBucket'],
    });
    assert.ok(lines.some((line) => /not every stack was applied/.test(line)));
  });

  it('sets no Terraform log level when it does not record', () => {
    const commands = new FakeCommands([GLOBAL_OUTPUTS]);
    const { deploy } = deployWith(commands);

    assert.equal(deploy.variables().TF_LOG_PATH, undefined);
    assert.equal(deploy.variables().TF_LOG_PROVIDER, undefined);
  });
});
