import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  ContainerEngine,
  EmulatorEndpoints,
  EmulatorStack,
} from '../emulator.mjs';
import {
  EmulatorRuntimeEnvironment,
  SimulatedDeploy,
} from '../simulated-deploy.mjs';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const SECRET_ARN =
  'arn:aws:secretsmanager:us-east-1:000000000000:secret:node-template-dev-identity-keys-Ab12';

const baseOutputs = (service) => ({
  fargate_environment: {
    value: {
      SERVICE_NAME: service,
      DB_AUTH: 'iam',
      DB_USER: `${service}_app`,
      DB_READER_USER: `${service}_reader`,
      VALKEY_USER: service,
      INTERNAL_API_SIGNER: 'sigv4',
      MESSAGING_NAME_PREFIX: 'node-template-dev',
    },
  },
  fargate_secrets: { value: { IDENTITY_SIGNING_KEYS: `${SECRET_ARN}:keys::` } },
  migrate_task: { value: { cluster_arn: 'arn:cluster' } },
  ...(service === 'identity'
    ? {
        signing_keys_task: {
          value: {
            environment: { IDENTITY_SIGNING_KEYS_SECRET_ARN: SECRET_ARN },
          },
        },
        seed_task: { value: { cluster_arn: 'arn:cluster' } },
        smoke_account_secret_arn: {
          value:
            'arn:aws:secretsmanager:us-east-1:000000000000:secret:smoke-Cd34',
        },
      }
    : {}),
});

/**
 * Records every command and answers like the emulator: service-base outputs per init, an empty signing key secret
 * until the signing-keys task ran, image ids, and the change count of a plan.
 */
class FakeCommands {
  constructor(options = {}) {
    this.calls = [];
    this.changes = options.changes ?? '0';
    this.failing = options.failing ?? [];
    this.backend = '';
    this.keysWritten = false;
  }

  run(command, args, options = {}) {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const answer = (stdout = '', status = 0) => ({
      status,
      stdout,
      stderr: '',
    });
    if (this.failing.some((pattern) => line.includes(pattern)))
      return answer('', 1);
    const init = args.find((arg) => arg.startsWith('-backend-config='));
    if (init !== undefined) this.backend = init;
    if (line.includes(' output -json')) {
      const service =
        /services\/([a-z]+)\/base/.exec(this.backend)?.[1] ?? 'identity';
      return answer(JSON.stringify(baseOutputs(service)));
    }
    if (line.includes('signing-keys.mjs')) this.keysWritten = true;
    if (line.includes('get-secret-value')) {
      return line.includes('keys') && !this.keysWritten
        ? answer('', 255)
        : answer('{"keys":[{"kid":"k1"}]}');
    }
    if (line.includes('plan-changes-cli.mjs count'))
      return answer(`${this.changes}\n`);
    if (line.includes('image inspect')) return answer('sha256:0123abcd\n');
    return answer();
  }

  lines() {
    return this.calls.map((call) => call.line);
  }

  index(fragment, from = 0) {
    return this.lines().findIndex(
      (line, i) => i >= from && line.includes(fragment),
    );
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

/** Records the work tree it was asked to prepare. */
class RecordingTerraform {
  prepare(target) {
    this.target = target;
    return [];
  }
}

const folders = [];
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const deployWith = (commands, options = {}) => {
  const workDir = mkdtempSync(join(tmpdir(), 'simulated-deploy-'));
  folders.push(workDir);
  const env = {
    PATH: process.env.PATH,
    AWS_PROFILE: 'dev-admin',
    AWS_SESSION_TOKEN: 'from-a-real-session',
    CONTAINER_ENGINE: 'docker',
  };
  const stack = new EmulatorStack({
    root: ROOT,
    engine: new ContainerEngine({ runner: commands, env }),
    runner: commands,
    sleeper: new InstantSleeper(),
    stateDir: workDir,
    log: () => {},
    env,
  });
  const lines = [];
  const deploy = new SimulatedDeploy({
    root: ROOT,
    stack,
    terraform: new RecordingTerraform(),
    endpoints: new EmulatorEndpoints(ROOT),
    runner: commands,
    sleeper: new InstantSleeper(),
    log: (line) => lines.push(line),
    env,
    workDir,
    build: options.build ?? true,
    keep: false,
    gatewayPort: '18580',
  });
  return { deploy, lines, workDir };
};

describe('SimulatedDeploy', () => {
  it('applies every stack in the pipeline order, with each service tasks between its service-base and service', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const applies = commands
      .lines()
      .filter((line) => line.includes('deploy-aws.sh apply'))
      .map((line) => line.split('deploy-aws.sh apply ')[1]);
    assert.deepEqual(applies.slice(0, 6), [
      'global',
      'network',
      'platform',
      'data',
      'messaging',
      'edge',
    ]);
    assert.deepEqual(applies.slice(6, 8), [
      'service-base billing',
      'service billing',
    ]);
    const base = commands.index('deploy-aws.sh apply service-base identity');
    const keys = commands.index('signing-keys.mjs', base);
    const migrate = commands.index('migrate.mjs all', base);
    const shards = commands.index('INSERT INTO shard_instances', migrate);
    const service = commands.index('deploy-aws.sh apply service identity');
    assert.ok(
      base < keys && keys < migrate && migrate < shards && shards < service,
    );
    assert.ok(commands.index('migrate.mjs all', shards) < service);
  });

  it('plans every stack a second time and fails when a plan changes anything', () => {
    const commands = new FakeCommands({ changes: '3' });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /second plan of global changes 3 addresses/.test(line),
      ),
    );
    assert.equal(commands.index('jest'), -1);
  });

  it('runs the suite after the first deploy, the rollback to the previous digest and the restore drill', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const lines = commands.lines();
    const suites = lines
      .map((line, i) => (line.includes('jest --config') ? i : -1))
      .filter((i) => i >= 0);
    assert.equal(suites.length, 3);
    const next = commands.index('nt-emulator/tasks:next', suites[0]);
    const back = commands.index('nt-emulator/tasks:release', next);
    assert.ok(suites[0] < next && next < back && back < suites[1]);
    const dump = commands.index('pg_dump', suites[1]);
    const drop = commands.index(
      'DROP DATABASE tasks_shard_0 WITH (FORCE)',
      dump,
    );
    const restore = commands.index('pg_restore', drop);
    assert.ok(dump < drop && drop < restore && restore < suites[2]);
    const destroys = lines
      .filter((line) => line.includes('deploy-aws.sh destroy'))
      .map((line) => line.split('deploy-aws.sh destroy ')[1]);
    assert.deepEqual(destroys.slice(-6), [
      'edge',
      'messaging',
      'data',
      'platform',
      'network',
      'global',
    ]);
    assert.equal(destroys[0], 'service tasks');
  });

  it('pins the service stacks to an image digest and passes the smoke account the seed received', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    deploy.run();

    const apply = commands.calls.find((call) =>
      call.line.includes('deploy-aws.sh apply service tasks'),
    );
    assert.equal(
      apply.options.env.TF_VAR_image,
      '000000000000.dkr.ecr.us-east-1.amazonaws.com/nt-emulator-tasks@sha256:0123abcd',
    );
    const put = commands.calls.find((call) =>
      call.line.includes('put-secret-value'),
    );
    const suite = commands.calls.find((call) =>
      call.line.includes('jest --config'),
    );
    assert.ok(put.line.endsWith(suite.options.env.SMOKE_ACCOUNT));
    assert.equal(suite.options.env.SMOKE_BASE_URL, 'http://127.0.0.1:18580');
  });

  it('never gives a command an AWS profile, session or credentials file, nor calls the aws CLI', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    deploy.run();

    for (const call of commands.calls) {
      assert.ok(!call.line.startsWith('aws '), call.line);
      const env = call.options.env ?? {};
      assert.equal(env.AWS_PROFILE, undefined, call.line);
      assert.equal(env.AWS_SESSION_TOKEN, undefined, call.line);
      if (call.line.includes('deploy-aws.sh')) {
        assert.equal(env.AWS_CONFIG_FILE, '/dev/null');
        assert.equal(env.AWS_SHARED_CREDENTIALS_FILE, '/dev/null');
        assert.equal(env.AWS_ACCESS_KEY_ID, 'test');
        assert.match(env.AWS_ENDPOINT_URL_SQS, /^http:\/\/127\.0\.0\.1:/);
      }
    }
  });

  it('removes its containers and only the images it built, by tag, and the emulator project, also on failure', () => {
    const commands = new FakeCommands({ failing: ['migrate.mjs all'] });
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    const lines = commands.lines();
    assert.ok(
      lines.some(
        (line) =>
          line.startsWith('docker rm -f ') &&
          line.includes(' nt-emulator-identity-worker '),
      ),
    );
    assert.ok(lines.includes('docker rmi nt-emulator/identity:release'));
    assert.ok(lines.includes('docker rmi nt-emulator/gateway:release'));
    assert.ok(
      lines.some((line) =>
        line.endsWith(
          'compose -p nt-emulator -f ' +
            join(ROOT, EmulatorStack.COMPOSE) +
            ' down -v',
        ),
      ),
    );
    assert.ok(lines.every((line) => !/\bprune\b/.test(line)));
  });

  it('builds no service image with --no-build and still derives the newer one from the loaded image', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands, { build: false });

    deploy.run();

    const lines = commands.lines();
    assert.equal(
      lines.filter((line) => line.includes('service.Dockerfile')).length,
      0,
    );
    assert.ok(lines.includes('docker rmi nt-emulator/tasks:next'));
    assert.ok(!lines.includes('docker rmi nt-emulator/tasks:release'));
  });
});

describe('EmulatorRuntimeEnvironment', () => {
  const runtime = new EmulatorRuntimeEnvironment({
    root: ROOT,
    endpoints: new EmulatorEndpoints(ROOT),
    databasePassword: 'emulator-db',
    internalSecret: 'emulator-hmac',
    services: ['identity', 'tasks'],
  });

  it('keeps the service-base variables and points the data plane, the SDK and internal calls at the emulator', () => {
    const values = runtime.forService(
      'tasks',
      baseOutputs('tasks').fargate_environment.value,
      { TASKS_SECRET: 'from-secrets-manager' },
    );

    assert.equal(values.MESSAGING_NAME_PREFIX, 'node-template-dev');
    assert.equal(values.TASKS_SECRET, 'from-secrets-manager');
    assert.equal(values.DB_AUTH, 'password');
    assert.equal(values.DB_USER, 'platform');
    assert.equal(values.DB_PASSWORD, 'emulator-db');
    assert.equal(values.INTERNAL_API_SIGNER, 'hmac');
    assert.deepEqual(JSON.parse(values.INTERNAL_API_BASE_URLS), {
      identity: 'http://identity:3000',
      tasks: 'http://tasks:3000',
    });
    assert.equal(values.AWS_ENDPOINT_URL_SQS, 'http://localstack:4566');
    assert.equal(values.DB_READER_USER, undefined);
    assert.equal(values.VALKEY_USER, undefined);
  });

  it('gives every changed or removed variable its reason', () => {
    const keys = [
      ...Object.keys(runtime.settings.environment),
      ...runtime.settings.removed,
    ];

    assert.deepEqual(
      keys.filter((name) => !runtime.settings.reasons[name]),
      [],
    );
    assert.deepEqual(
      Object.keys(runtime.settings.reasons).sort(),
      [...keys].sort(),
    );
  });

  it('reads an ECS valueFrom as a secret id and an optional JSON key', () => {
    assert.deepEqual(
      EmulatorRuntimeEnvironment.secretReference(`${SECRET_ARN}:keys::`),
      {
        secretId: SECRET_ARN,
        key: 'keys',
      },
    );
    assert.deepEqual(EmulatorRuntimeEnvironment.secretReference(SECRET_ARN), {
      secretId: SECRET_ARN,
      key: undefined,
    });
    assert.equal(
      EmulatorRuntimeEnvironment.secretValue('{"keys":[1]}', 'keys'),
      '[1]',
    );
    assert.equal(EmulatorRuntimeEnvironment.secretValue('{"a":"b"}', 'a'), 'b');
    assert.throws(
      () => EmulatorRuntimeEnvironment.secretReference('arn:aws:ssm:x'),
      /not a Secrets Manager/,
    );
  });
});
