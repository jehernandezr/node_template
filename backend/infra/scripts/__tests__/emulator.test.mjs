import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  ContainerEngine,
  EmulatorCoverage,
  EmulatorEndpoints,
  EmulatorStack,
  EmulatorTerraform,
} from '../emulator.mjs';
import { SimulatedDeploy } from '../simulated-deploy.mjs';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const PORTS = {
  localstack: '4566',
  moto: '5050',
  postgres: '15432',
  valkey: '16379',
};

/** Records every command and answers from rules matched against the joined command line. */
class FakeCommands {
  constructor(rules = []) {
    this.rules = rules;
    this.calls = [];
  }

  run(command, args, options = {}) {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const rule = this.rules.find(([pattern]) => line.includes(pattern));
    return rule === undefined
      ? { status: 0, stdout: '', stderr: '' }
      : { status: rule[1], stdout: rule[2] ?? '', stderr: '' };
  }

  lines() {
    return this.calls.map((call) => call.line);
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

const folders = [];
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'emulator-'));
  folders.push(dir);
  return dir;
};
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const stackWith = (commands, env = {}, profile = undefined) =>
  new EmulatorStack({
    root: ROOT,
    engine: new ContainerEngine({ runner: commands, env }),
    runner: commands,
    sleeper: new InstantSleeper(),
    stateDir: folder(),
    log: () => {},
    env,
    profile,
  });

describe('ContainerEngine', () => {
  it('finds the engine socket from DOCKER_HOST, then Podman, then the Docker default, and refuses a remote one', () => {
    const podman = new FakeCommands([
      [
        'podman info --format {{.Host.RemoteSocket.Path}}',
        0,
        '/run/user/7/podman/podman.sock\n',
      ],
    ]);

    assert.equal(
      new ContainerEngine({
        runner: podman,
        env: { DOCKER_HOST: 'unix:///srv/engine.sock' },
      }).socket(),
      '/srv/engine.sock',
    );
    assert.equal(
      new ContainerEngine({
        runner: podman,
        env: { CONTAINER_ENGINE: 'podman' },
      }).socket(),
      '/run/user/7/podman/podman.sock',
    );
    assert.equal(
      new ContainerEngine({
        runner: new FakeCommands(),
        env: { CONTAINER_ENGINE: 'docker' },
      }).socket(),
      '/var/run/docker.sock',
    );
    assert.throws(
      () =>
        new ContainerEngine({
          runner: podman,
          env: { DOCKER_HOST: 'ssh://host' },
        }).socket(),
      /not a local socket/,
    );
  });

  it('uses CONTAINER_ENGINE, then docker when it answers, then podman', () => {
    assert.equal(
      new ContainerEngine({
        runner: new FakeCommands(),
        env: { CONTAINER_ENGINE: 'podman' },
      }).name(),
      'podman',
    );
    assert.equal(
      new ContainerEngine({ runner: new FakeCommands(), env: {} }).name(),
      'docker',
    );
    assert.equal(
      new ContainerEngine({
        runner: new FakeCommands([['docker version', 1]]),
        env: {},
      }).name(),
      'podman',
    );
    assert.throws(
      () =>
        new ContainerEngine({
          runner: new FakeCommands(),
          env: { CONTAINER_ENGINE: 'nerdctl' },
        }).name(),
      /docker or podman/,
    );
  });

  it('limits memory on docker and on podman only with the memory cgroup controller', () => {
    const podman = (controllers) =>
      new ContainerEngine({
        runner: new FakeCommands([['podman info', 0, controllers]]),
        env: { CONTAINER_ENGINE: 'podman' },
      }).limitsMemory();

    assert.equal(
      new ContainerEngine({
        runner: new FakeCommands(),
        env: {},
      }).limitsMemory(),
      true,
    );
    assert.equal(podman('[cpu pids]'), false);
    assert.equal(podman('[cpu memory pids]'), true);
  });
});

describe('EmulatorStack', () => {
  it('starts only its own compose project and waits until each emulator answers', () => {
    const commands = new FakeCommands();

    stackWith(commands).up();

    const lines = commands.lines();
    assert.ok(
      lines[1].startsWith(
        `docker compose -p nt-emulator -f ${join(ROOT, EmulatorStack.COMPOSE)} up -d`,
      ),
    );
    for (const service of ['localstack', 'moto', 'postgres', 'valkey']) {
      assert.ok(lines.some((line) => line.includes(`exec -T ${service} `)));
    }
    assert.ok(lines.every((line) => !/\bprune\b|\brm -f\b/.test(line)));
  });

  it('removes its volumes only on reset, and keeps them on down', () => {
    const commands = new FakeCommands();
    const stack = stackWith(commands);

    stack.down();
    stack.reset();

    const composeCalls = commands
      .lines()
      .filter((line) => line.includes(' compose '));
    assert.match(composeCalls[0], / down$/);
    assert.match(composeCalls[1], / down -v$/);
  });

  it('drops the memory limits on an engine that cannot enforce them', () => {
    const commands = new FakeCommands([['podman info', 0, '[cpu pids]']]);

    stackWith(commands, { CONTAINER_ENGINE: 'podman' }).down();

    const env = commands.calls.find((call) => call.line.includes(' down'))
      .options.env;
    for (const name of EmulatorStack.MEMORY_VARIABLES)
      assert.equal(env[name], '0');
    assert.equal(env.EMULATOR_LOCALSTACK_PORT, '4566');
  });

  it('generates the database password once, readable only by its owner', () => {
    const stack = stackWith(new FakeCommands());

    const first = stack.databasePassword();

    assert.equal(stack.databasePassword(), first);
    assert.ok(first.length >= 32);
    assert.equal(
      statSync(join(stack.stateDir, EmulatorStack.PASSWORD_FILE)).mode & 0o077,
      0,
    );
  });

  it('reports each emulator and fails the status when one does not answer', () => {
    const lines = [];
    const commands = new FakeCommands([['exec -T moto', 1]]);
    const stack = stackWith(commands);
    stack.log = (line) => lines.push(line);

    assert.equal(stack.status(), false);
    assert.deepEqual(lines, [
      'localstack: ready',
      'moto: not answering',
      'postgres: ready',
      'valkey: ready',
    ]);
  });

  it('keeps its state on disk, never under /tmp, by default', () => {
    assert.equal(
      EmulatorStack.stateDir({ XDG_CACHE_HOME: '/home/u/.cache' }),
      '/home/u/.cache/nt-emulator',
    );
    assert.equal(
      EmulatorStack.stateDir({ EMULATOR_STATE_DIR: '/srv/e' }),
      '/srv/e',
    );
  });

  it('publishes every port on the loopback address only and names its volumes, network and containers', () => {
    const compose = readFileSync(join(ROOT, EmulatorStack.COMPOSE), 'utf8');
    const full = readFileSync(join(ROOT, EmulatorStack.FULL_COMPOSE), 'utf8');

    assert.match(compose, /^name: nt-emulator$/m);
    for (const text of [compose, full]) {
      for (const port of text.match(/- '[^']*:\d+'/g)) {
        assert.match(port, /^- '127\.0\.0\.1:/);
      }
      for (const name of text.match(/^ {4}(?:container_)?name: .+$/gm)) {
        assert.match(name, /name: nt-emulator(-|$)/);
      }
    }
    assert.doesNotMatch(compose, /docker\.sock|podman\.sock/);
    assert.match(full, /EMULATOR_ENGINE_SOCKET.*:\/var\/run\/docker\.sock/);
  });

  it('starts the light profile from one file and the full profile from both, and stops every service', () => {
    const commands = new FakeCommands([
      [
        'podman info --format {{.Host.RemoteSocket.Path}}',
        0,
        '/run/user/1000/podman/podman.sock\n',
      ],
    ]);
    const light = stackWith(commands, { CONTAINER_ENGINE: 'podman' });
    const full = stackWith(commands, { CONTAINER_ENGINE: 'podman' }, 'full');

    light.up();
    full.up();
    light.down();

    const ups = commands.lines().filter((line) => line.endsWith(' up -d'));
    assert.equal(ups[0].split(' -f ').length, 2);
    assert.match(ups[1], /emulator\.full\.compose\.yml up -d$/);
    assert.match(
      commands.lines().find((line) => line.endsWith(' down')),
      /emulator\.full\.compose\.yml down$/,
    );
    for (const probe of [
      'exec -T postgres-replica ',
      'exec -T valkey-cluster-1 ',
    ]) {
      assert.ok(commands.lines().some((line) => line.includes(probe)));
    }
    const env = commands.calls.find((call) => call.line.endsWith(' up -d'))
      .options.env;
    assert.equal(
      env.EMULATOR_ENGINE_SOCKET,
      '/run/user/1000/podman/podman.sock',
    );
    assert.equal(
      readFileSync(join(full.stateDir, EmulatorStack.PROFILE_FILE), 'utf8'),
      'full',
    );
  });

  it('keeps the full profile and the service containers of the simulated deploy within 2 GB of memory and 4 GB of swap', () => {
    const limits = (file) => {
      const found = {};
      let service;
      for (const line of readFileSync(join(ROOT, file), 'utf8').split('\n')) {
        service = /^ {2}([a-z0-9-]+):/.exec(line)?.[1] ?? service;
        const limit = /^ {4}mem_limit: \$\{[A-Z_]+:-(\d+)([mg])\}/.exec(line);
        if (limit !== null) {
          found[service] = Number(limit[1]) * (limit[2] === 'g' ? 1024 : 1);
        }
      }
      return found;
    };
    const effective = {
      ...limits(EmulatorStack.COMPOSE),
      ...limits(EmulatorStack.FULL_COMPOSE),
    };
    const services = 10 * Number.parseInt(SimulatedDeploy.RUNTIME_MEMORY, 10);

    assert.equal(
      Object.keys(effective).length,
      9,
      Object.keys(effective).join(),
    );
    assert.ok(
      Object.values(effective).reduce((sum, size) => sum + size, 0) +
        services <=
        6 * 1024,
    );
  });

  it('uses the profile asked for, else the one last started, and rejects another', () => {
    const dir = folder();

    assert.equal(EmulatorStack.profileFor(undefined, dir), 'light');
    assert.equal(EmulatorStack.profileFor('full', dir), 'full');
    const started = stackWith(new FakeCommands(), {}, 'full');
    started.up();
    assert.equal(EmulatorStack.profileFor(undefined, started.stateDir), 'full');
    assert.throws(() => EmulatorStack.profileFor('huge', dir), /light or full/);
  });

  it('removes the Lambda containers LocalStack left, only by their name prefix, before it stops', () => {
    const commands = new FakeCommands([
      ['ps -aq --filter name=nt-emulator-localstack-lambda', 0, 'abc\ndef\n'],
    ]);

    stackWith(commands).destroy();

    const lines = commands.lines();
    assert.ok(lines.includes('docker rm -f abc def'));
    assert.match(lines.at(-1), / down -v$/);
  });

  it('replaces one service with an empty volume and new settings', () => {
    const commands = new FakeCommands();
    const stack = stackWith(commands, {}, 'full');

    stack.recreate(
      {
        service: 'openobserve',
        container: 'nt-emulator-openobserve',
        volume: 'nt-emulator-openobserve',
      },
      { EMULATOR_OPENOBSERVE_PASSWORD: 'from-the-secret' },
    );

    const lines = commands.lines();
    assert.ok(lines.includes('docker rm -f nt-emulator-openobserve'));
    assert.ok(lines.includes('docker volume rm nt-emulator-openobserve'));
    const up = commands.calls.find((call) =>
      call.line.endsWith(' up -d openobserve'),
    );
    assert.equal(
      up.options.env.EMULATOR_OPENOBSERVE_PASSWORD,
      'from-the-secret',
    );
    assert.equal(stack.openObserveLogin().password, 'from-the-secret');
  });
});

describe('EmulatorEndpoints', () => {
  const endpoints = new EmulatorEndpoints(ROOT);

  it('sends the data plane the services use to LocalStack and the API-level rest to Moto', () => {
    for (const service of ['sqs', 'sns', 's3', 'kms', 'secretsmanager']) {
      assert.equal(endpoints.emulatorOf(service), 'localstack');
    }
    for (const service of [
      'rds',
      'ecs',
      'elbv2',
      'elasticache',
      'vpclattice',
      'wafv2',
      'cloudfront',
    ]) {
      assert.equal(endpoints.emulatorOf(service), 'moto');
    }
    assert.throws(
      () => endpoints.emulatorOf('braket'),
      /no emulator for braket/,
    );
  });

  it('lists every LocalStack service it routes in the SERVICES of emulator.env', () => {
    const settings = EmulatorStack.parse(
      readFileSync(join(ROOT, EmulatorStack.SETTINGS), 'utf8'),
    );
    const enabled = settings.EMULATOR_LOCALSTACK_SERVICES.split(',');
    const routed = Object.entries(endpoints.endpoints)
      .filter(([, emulator]) => emulator === 'localstack')
      .map(([service]) => service);

    assert.deepEqual(
      routed.filter((service) => !enabled.includes(service)),
      [],
    );
  });

  it('overrides every aws provider of a stack, its backend and its remote states, with test credentials', () => {
    const hcl = endpoints.terraformOverride({
      aliases: ['us_east_1'],
      ports: PORTS,
      readsRemoteState: true,
    });

    assert.equal((hcl.match(/^provider "aws" \{$/gm) ?? []).length, 2);
    assert.match(hcl, /alias = "us_east_1"/);
    assert.equal(
      (hcl.match(/default_tags \{\n {4}tags = \{\}\n {2}\}/g) ?? []).length,
      2,
    );
    assert.match(
      hcl,
      /backend "s3" \{\n {4}endpoints {19}= \{ s3 = "http:\/\/127\.0\.0\.1:4566" \}/,
    );
    assert.match(hcl, /remote_state_config = \{/);
    assert.match(hcl, / {4}rds = "http:\/\/127\.0\.0\.1:5050"/);
    assert.match(hcl, / {4}sqs = "http:\/\/127\.0\.0\.1:4566"/);
    assert.equal((hcl.match(/access_key {18}= "test"/g) ?? []).length, 4);
    assert.doesNotMatch(hcl, /profile|amazonaws\.com/);
  });

  it('gives the SDK of the services one endpoint per service on the emulator network', () => {
    const env = endpoints.sdkEnvironment((emulator) =>
      endpoints.networkUrl(emulator),
    );

    assert.equal(env.AWS_ENDPOINT_URL, undefined);
    assert.equal(env.AWS_ENDPOINT_URL_SESV2, 'http://moto:5000');
    assert.equal(env.AWS_ENDPOINT_URL_SQS, 'http://localstack:4566');
    assert.equal(env.AWS_ENDPOINT_URL_RDS, 'http://moto:5000');
    assert.equal(env.AWS_ACCESS_KEY_ID, 'test');
  });
});

describe('EmulatorTerraform', () => {
  it('ignores what the emulator does not read back, after the ignore_changes a resource declares', () => {
    const work = folder();
    const target = join(work, EmulatorTerraform.SOURCE);
    const terraform = new EmulatorTerraform({
      root: ROOT,
      endpoints: new EmulatorEndpoints(ROOT),
      ports: PORTS,
    });

    terraform.prepare(work);

    const fargate = readFileSync(
      join(
        target,
        'modules',
        'service-fargate',
        EmulatorTerraform.DRIFT_OVERRIDE,
      ),
      'utf8',
    );
    assert.match(
      fargate,
      /resource "aws_ecs_service" "this" \{\n {2}wait_for_steady_state = false\n {2}lifecycle \{\n {4}ignore_changes = \[desired_count, capacity_provider_strategy, enable_execute_command, health_check_grace_period_seconds, vpc_lattice_configurations\]/,
    );
    assert.match(
      fargate,
      /resource "aws_vpc_security_group_ingress_rule" "[a-z_]+" \{\n {2}lifecycle \{\n {4}ignore_changes = \[description, referenced_security_group_id\]/,
    );
    assert.match(
      readFileSync(
        join(target, 'modules', 'valkey', EmulatorTerraform.DRIFT_OVERRIDE),
        'utf8',
      ),
      /resource "aws_cloudwatch_metric_alarm" "memory" \{\n {2}tags = \{\}\n\}/,
    );
    for (const [type, entry] of Object.entries(terraform.drift)) {
      assert.ok(
        (entry.ignore ?? []).length + Object.keys(entry.values ?? {}).length >
          0 || entry.destroy === false,
        type,
      );
      assert.ok(entry.reason !== '', type);
    }
    assert.ok(
      terraform.undeletableTypes().includes('aws_vpclattice_target_group'),
    );
    assert.doesNotMatch(
      readFileSync(
        join(
          target,
          'modules',
          'service-fargate',
          EmulatorTerraform.DRIFT_OVERRIDE,
        ),
        'utf8',
      ),
      /aws_vpclattice/,
    );
    assert.equal(
      existsSync(
        join(
          ROOT,
          EmulatorTerraform.SOURCE,
          'modules',
          'service-fargate',
          EmulatorTerraform.DRIFT_OVERRIDE,
        ),
      ),
      false,
    );
  });

  it('copies the tree with a provider override in each stack and the emulator overrides, leaving the source alone', () => {
    const work = folder();
    const target = join(work, EmulatorTerraform.SOURCE);
    const terraform = new EmulatorTerraform({
      root: ROOT,
      endpoints: new EmulatorEndpoints(ROOT),
      ports: PORTS,
    });

    const stacks = terraform.prepare(work);

    assert.equal(
      readFileSync(join(work, '.nvmrc'), 'utf8'),
      readFileSync(join(ROOT, '.nvmrc'), 'utf8'),
    );

    assert.deepEqual(stacks, [
      'data',
      'edge',
      'global',
      'messaging',
      'network',
      'platform',
      'service',
      'service-base',
    ]);
    for (const stack of stacks) {
      assert.ok(
        existsSync(
          join(target, 'stacks', stack, EmulatorTerraform.PROVIDER_OVERRIDE),
        ),
      );
    }
    assert.match(
      readFileSync(
        join(target, 'stacks', 'edge', EmulatorTerraform.PROVIDER_OVERRIDE),
        'utf8',
      ),
      /alias = "us_east_1"/,
    );
    assert.doesNotMatch(
      readFileSync(
        join(target, 'stacks', 'global', EmulatorTerraform.PROVIDER_OVERRIDE),
        'utf8',
      ),
      /remote_state_config/,
    );
    assert.ok(
      existsSync(join(target, 'modules', 'valkey', 'emulator_override.tf')),
    );
    assert.ok(
      !existsSync(
        join(
          ROOT,
          EmulatorTerraform.SOURCE,
          'stacks',
          'edge',
          EmulatorTerraform.PROVIDER_OVERRIDE,
        ),
      ),
    );
    assert.ok(
      !existsSync(
        join(
          ROOT,
          EmulatorTerraform.SOURCE,
          'modules',
          'valkey',
          'emulator_override.tf',
        ),
      ),
    );
  });
});

describe('EmulatorCoverage', () => {
  const coverage = new EmulatorCoverage(ROOT);

  it('puts every resource type of the stacks and modules in exactly one category, each with its reason', () => {
    assert.deepEqual(coverage.problems(), []);
  });

  it('applies the data plane the services use in an emulator that serves it', () => {
    const emulated = coverage.typesIn('emulated');

    for (const type of [
      'aws_sqs_queue',
      'aws_sns_topic',
      'aws_sns_topic_subscription',
      'aws_s3_bucket',
      'aws_secretsmanager_secret',
    ]) {
      assert.ok(emulated.includes(type), type);
    }
  });
});
