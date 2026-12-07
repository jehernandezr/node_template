import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ContainerEngine,
  EmulatorCertificates,
  EmulatorCoverage,
  EmulatorEndpoints,
  EmulatorRouter,
  EmulatorStack,
  EmulatorTerraform,
  EmulatorTlsProbe,
  ShellAssignments,
} from '../emulator.ts';
import { SimulatedDeploy } from '../simulated-deploy.ts';
import type {
  CommandOptions,
  CommandResult,
} from '../../scripts/command-runner.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
const PORTS = {
  localstack: '4566',
  moto: '5050',
  postgres: '15432',
  valkey: '16379',
};

/** Records every command and answers from rules matched against the joined command line. */
class FakeCommands {
  rules: [string, number, string?][];
  calls: { line: string; options: CommandOptions }[];

  constructor(rules: [string, number, string?][] = []) {
    this.rules = rules;
    this.calls = [];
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

  lines() {
    return this.calls.map((call) => call.line);
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

const folders: string[] = [];
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'emulator-'));
  folders.push(dir);
  return dir;
};
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const stackWith = (
  commands: FakeCommands,
  env: NodeJS.ProcessEnv = {},
  profile: string | undefined = undefined,
): EmulatorStack =>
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
    const podman = (controllers: string): boolean =>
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

    const env = commands.calls.find((call) => call.line.includes(' down'))!
      .options.env!;
    for (const name of EmulatorStack.MEMORY_VARIABLES)
      assert.equal(env[name], '0');
    assert.equal(env.EMULATOR_AWS_PORT, '4566');
  });

  it('writes the aws router configuration before it starts the stack, and passes its path to compose', () => {
    const commands = new FakeCommands();
    const stack = stackWith(commands);

    stack.up();

    assert.equal(
      readFileSync(stack.routerConfig(), 'utf8'),
      new EmulatorRouter(new EmulatorEndpoints(ROOT)).config(),
    );
    const up = commands.calls.find((call) => call.line.includes(' up -d'))!;
    assert.equal(up.options.env!.EMULATOR_ROUTER_CONFIG, stack.routerConfig());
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
    const lines: string[] = [];
    const commands = new FakeCommands([['exec -T moto', 1]]);
    const stack = stackWith(commands);
    stack.log = (line) => lines.push(line);

    assert.equal(stack.status(), false);
    assert.deepEqual(lines, [
      'aws: ready',
      'localstack: ready',
      'moto: not answering',
      'postgres: ready',
      'valkey: ready',
      'openobserve: ready',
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
      for (const port of text.match(/- '[^']*:\d+'/g)!) {
        assert.match(port, /^- '127\.0\.0\.1:/);
      }
      for (const name of text.match(/^ {4}(?:container_)?name: .+$/gm)!) {
        assert.match(name, /name: nt-emulator(-|$)/);
      }
    }
    assert.doesNotMatch(compose, /docker\.sock|podman\.sock/);
    assert.match(full, /EMULATOR_ENGINE_SOCKET.*:\/var\/run\/docker\.sock/);
  });

  it('gives each Moto DB instance its own resource id, so the provider reads back a second instance', () => {
    const compose = readFileSync(join(ROOT, EmulatorStack.COMPOSE), 'utf8');
    const moto = compose.slice(
      compose.indexOf('\n  moto:'),
      compose.indexOf('\n  postgres:'),
    );
    assert.match(moto, /PYTHONPATH: \/emulator\/moto$/m);
    assert.match(
      moto,
      /- \.\/moto\/sitecustomize\.py:\/emulator\/moto\/sitecustomize\.py:ro$/m,
    );

    const fake = mkdtempSync(join(tmpdir(), 'nt-moto-'));
    after(() => rmSync(fake, { recursive: true, force: true }));
    mkdirSync(join(fake, 'moto', 'rds'), { recursive: true });
    writeFileSync(join(fake, 'moto', '__init__.py'), '');
    writeFileSync(join(fake, 'moto', 'rds', '__init__.py'), '');
    writeFileSync(
      join(fake, 'moto', 'rds', 'models.py'),
      [
        'class DBInstance:',
        '    def __init__(self, backend, db_instance_identifier):',
        '        self.db_instance_identifier = db_instance_identifier',
        '        self.dbi_resource_id = "db-M5ENSHXFPU6XHZ4G4ZEI5QIO2U"',
        '',
      ].join('\n'),
    );
    const patch = join(ROOT, 'backend/infra/emulator/moto');
    const ids = execFileSync(
      'python3',
      [
        '-S',
        '-B',
        '-c',
        [
          'import sys',
          `sys.path[:0] = [${JSON.stringify(fake)}, ${JSON.stringify(patch)}]`,
          'import sitecustomize',
          'from moto.rds.models import DBInstance',
          'names = ["node-template-dev-postgres", "node-template-staging-postgres", "node-template-dev-postgres"]',
          'print(" ".join(DBInstance(None, name).dbi_resource_id for name in names))',
        ].join('\n'),
      ],
      { encoding: 'utf8' },
    )
      .trim()
      .split(' ');

    assert.equal(ids.length, 3);
    assert.notEqual(ids[0], ids[1]);
    assert.equal(ids[0], ids[2]);
    for (const id of ids) {
      assert.match(id, /^db-[0-9A-Z]{26}$/);
    }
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
      commands.lines().find((line) => line.endsWith(' down'))!,
      /emulator\.full\.compose\.yml down$/,
    );
    for (const probe of [
      'exec -T postgres-replica ',
      'exec -T valkey-cluster-1 ',
    ]) {
      assert.ok(commands.lines().some((line) => line.includes(probe)));
    }
    const env = commands.calls.find((call) => call.line.endsWith(' up -d'))!
      .options.env!;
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
    const limits = (file: string): Record<string, number> => {
      const found: Record<string, number> = {};
      let service: string | undefined;
      for (const line of readFileSync(join(ROOT, file), 'utf8').split('\n')) {
        service = /^ {2}([a-z0-9-]+):/.exec(line)?.[1] ?? service;
        const limit = /^ {4}mem_limit: \$\{[A-Z_]+:-(\d+)([mg])\}/.exec(line);
        if (limit !== null) {
          found[service!] = Number(limit[1]) * (limit[2] === 'g' ? 1024 : 1);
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
      10,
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
    assert.match(lines.at(-1)!, / down -v$/);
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
    )!;
    assert.equal(
      up.options.env!.EMULATOR_OPENOBSERVE_PASSWORD,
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

  it('overrides every aws provider of a stack, its backend and its remote states, with the credentials of the command', () => {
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
    assert.doesNotMatch(hcl, /access_key|secret_key/);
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

  it('names the emulated account through the access key', () => {
    const env = endpoints.sdkEnvironment(
      (emulator) => endpoints.networkUrl(emulator),
      '000000000002',
    );

    assert.equal(env.AWS_ACCESS_KEY_ID, '000000000002');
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

  it('names the emulated types no applied state holds', () => {
    const emulated = coverage.typesIn(EmulatorCoverage.EMULATED);
    const applied = new Set(
      emulated.filter((type) => type !== 'aws_lambda_event_source_mapping'),
    );

    assert.deepEqual(coverage.emulatedMissingFrom(applied), [
      'aws_lambda_event_source_mapping',
    ]);
    assert.deepEqual(coverage.emulatedMissingFrom(new Set(emulated)), []);
  });

  it('gives the WAF types their own reason: the edge stack applies without its certificate', () => {
    for (const type of [
      'aws_wafv2_web_acl',
      'aws_wafv2_web_acl_logging_configuration',
    ]) {
      assert.match(coverage.entries[type].reason, /without its certificate/);
      assert.doesNotMatch(
        coverage.entries[type].reason,
        /cache, origin request/,
      );
    }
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

describe('EmulatorCertificates', () => {
  it('creates a CA and a server certificate for every data store host, with keys only the containers read', () => {
    const commands = new FakeCommands();
    const stateDir = folder();
    const certificates = new EmulatorCertificates({
      stateDir,
      runner: commands,
    });

    certificates.ensure();

    const dir = join(stateDir, EmulatorCertificates.FOLDER);
    assert.equal(statSync(dir).mode & 0o077, 0);
    assert.equal(
      statSync(join(dir, EmulatorCertificates.CA_KEY)).mode & 0o077,
      0,
    );
    assert.equal(
      statSync(join(dir, EmulatorCertificates.SERVER_KEY)).mode & 0o777,
      0o644,
    );
    const calls = commands.lines();
    assert.equal(calls.length, 3);
    assert.match(
      calls[0],
      /^openssl req -x509 -new -key \S+ca\.key -out \S+ca\.pem /,
    );
    assert.match(calls[0], /basicConstraints=critical,CA:TRUE/);
    assert.match(
      calls[2],
      /^openssl x509 -req .* -CA \S+ca\.pem -CAkey \S+ca\.key /,
    );
    const extensions = readFileSync(
      join(dir, EmulatorCertificates.EXTENSIONS),
      'utf8',
    );
    for (const host of [
      'postgres',
      'postgres-replica',
      'valkey-cluster-1',
      'valkey-cluster-2',
      'valkey-cluster-3',
    ]) {
      assert.ok(extensions.includes(`DNS:${host}`), host);
    }
    assert.match(extensions, /IP:127\.0\.0\.1/);
    assert.match(extensions, /^extendedKeyUsage=serverAuth,clientAuth$/m);
    assert.match(extensions, /^authorityKeyIdentifier=keyid,issuer$/m);
  });

  const SAN = `X509v3 Subject Alternative Name: \n    ${EmulatorCertificates.HOSTS.map((host) => `DNS:${host}`).join(', ')}, IP Address:127.0.0.1\n`;

  const heldMaterial = (
    options: { key?: boolean } = {},
  ): { stateDir: string; dir: string } => {
    const stateDir = folder();
    const dir = join(stateDir, EmulatorCertificates.FOLDER);
    mkdirSync(dir);
    writeFileSync(join(dir, EmulatorCertificates.CA), 'ca');
    writeFileSync(join(dir, EmulatorCertificates.SERVER), 'server');
    if (options.key !== false) {
      writeFileSync(join(dir, EmulatorCertificates.SERVER_KEY), 'key');
    }
    return { stateDir, dir };
  };

  const regenerated = (commands: FakeCommands): boolean =>
    commands.lines().some((line) => line.startsWith('openssl req -x509'));

  it('keeps current material: both certificates valid and every host named', () => {
    const commands = new FakeCommands([['-ext subjectAltName', 0, SAN]]);
    const { stateDir, dir } = heldMaterial();

    new EmulatorCertificates({ stateDir, runner: commands }).ensure();

    assert.ok(!regenerated(commands));
    assert.equal(
      commands.lines().filter((line) => line.includes('-checkend')).length,
      2,
    );
    assert.equal(
      readFileSync(join(dir, EmulatorCertificates.CA), 'utf8'),
      'ca',
    );
  });

  it('creates the material again when the server key is missing', () => {
    const commands = new FakeCommands([['-ext subjectAltName', 0, SAN]]);
    const { stateDir } = heldMaterial({ key: false });

    new EmulatorCertificates({ stateDir, runner: commands }).ensure();

    assert.ok(regenerated(commands));
  });

  it('creates the material again when a certificate expires soon', () => {
    const { stateDir, dir } = heldMaterial();
    const commands = new FakeCommands([
      [
        `-checkend 604800 -noout -in ${join(dir, EmulatorCertificates.SERVER)}`,
        1,
      ],
      ['-ext subjectAltName', 0, SAN],
    ]);

    new EmulatorCertificates({ stateDir, runner: commands }).ensure();

    assert.ok(regenerated(commands));
  });

  it('creates the material again when the certificate does not name every host', () => {
    const commands = new FakeCommands([
      [
        '-ext subjectAltName',
        0,
        'X509v3 Subject Alternative Name: \n    DNS:postgres, IP Address:127.0.0.1\n',
      ],
    ]);
    const { stateDir } = heldMaterial();

    new EmulatorCertificates({ stateDir, runner: commands }).ensure();

    assert.ok(regenerated(commands));
  });

  it('fails when openssl fails', () => {
    const commands = new FakeCommands([['openssl x509', 1]]);

    assert.throws(
      () =>
        new EmulatorCertificates({
          stateDir: folder(),
          runner: commands,
        }).ensure(),
      /openssl x509 failed/,
    );
  });

  it('is created when the full profile starts, and never for the light one', () => {
    const commands = new FakeCommands();

    stackWith(commands).up();
    assert.ok(!commands.lines().some((line) => line.startsWith('openssl ')));

    const full = stackWith(commands, {}, EmulatorStack.FULL);
    full.up();
    const lines = commands.lines();
    assert.ok(
      lines.findIndex((line) => line.startsWith('openssl ')) <
        lines.findIndex((line) => line.includes('full.compose.yml up -d')),
    );
    const env = commands.calls.find((call) =>
      call.line.includes('full.compose.yml up -d'),
    )!.options.env!;
    assert.equal(
      env.EMULATOR_TLS_DIR,
      join(full.stateDir, EmulatorCertificates.FOLDER),
    );
  });
});

/** Answers like the full profile: every plain connection refused, every TLS one accepted, unless told otherwise. */
class TlsCommands extends FakeCommands {
  accepts: (line: string) => boolean;
  refuses: (line: string) => boolean;

  static plain(line: string): boolean {
    return (
      line.includes('sslmode=disable') ||
      (line.includes('valkey-cli') && !line.includes('--tls'))
    );
  }

  constructor(
    accepts: (line: string) => boolean = () => false,
    refuses: (line: string) => boolean = () => false,
  ) {
    super();
    this.accepts = accepts;
    this.refuses = refuses;
  }

  override run(
    command: string,
    args: string[],
    options: CommandOptions = {},
  ): CommandResult {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    if (TlsCommands.plain(line))
      return { status: this.accepts(line) ? 0 : 1, stdout: '', stderr: '' };
    return { status: this.refuses(line) ? 1 : 0, stdout: '', stderr: '' };
  }
}

describe('EmulatorTlsProbe', () => {
  it('passes when every data store refuses plain text and accepts TLS with the emulator CA', () => {
    const commands = new TlsCommands();
    const probe = new EmulatorTlsProbe(
      stackWith(commands, {}, EmulatorStack.FULL),
    );

    assert.deepEqual(probe.problems(), []);
    const lines = commands.lines();
    for (const host of ['postgres', 'postgres-replica']) {
      assert.ok(
        lines.some(
          (line) =>
            line.includes(`host=${host} `) &&
            line.includes('sslmode=verify-full') &&
            line.includes(`sslrootcert=${EmulatorCertificates.containerCa()}`),
        ),
        host,
      );
    }
    assert.ok(
      lines.some((line) =>
        line.includes(
          `valkey-cli --tls --cacert ${EmulatorCertificates.containerCa()} -h valkey-cluster-2`,
        ),
      ),
    );
    assert.ok(
      lines
        .filter((line) => line.includes('psql'))
        .every((line) => line.includes('PGPASSWORD="$POSTGRES_PASSWORD" psql')),
    );
  });

  it('names a data store that accepts plain text or refuses TLS', () => {
    const commands = new TlsCommands(
      (line) => line.includes('host=postgres-replica '),
      (line) => line.includes('--tls') && line.includes('valkey-cluster-3'),
    );
    const probe = new EmulatorTlsProbe(
      stackWith(commands, {}, EmulatorStack.FULL),
    );

    assert.deepEqual(probe.problems(), [
      'postgres-replica accepted a connection without TLS',
      'valkey-cluster-3 did not answer a PING over TLS',
    ]);
  });
});

describe('the TLS of the full profile', () => {
  const full = readFileSync(join(ROOT, EmulatorStack.FULL_COMPOSE), 'utf8');
  const service = (name: string): string =>
    new RegExp(`^ {2}${name}:[^\\n]*\\n((?: {4}.*\\n|\\n)*)`, 'm').exec(
      full,
    )?.[1] ?? '';

  it('serves TLS on the primary and the replica, and refuses every TCP connection without it', () => {
    assert.match(service('postgres'), /'ssl=on'/);
    assert.match(service('postgres'), /primary-entrypoint\.sh/);
    for (const name of ['postgres', 'postgres-replica']) {
      for (const file of ['ca.pem', 'server.pem', 'server.key']) {
        assert.ok(
          service(name).includes(
            `\${EMULATOR_TLS_DIR:?set by emulator-cli.ts}/${file}:/emulator/tls/${file}:ro`,
          ),
          `${name} ${file}`,
        );
      }
    }
    const init = readFileSync(
      join(ROOT, 'backend/infra/emulator/postgres/primary-init.sh'),
      'utf8',
    );
    const rules = [...init.matchAll(/echo "(host\S* [^"]+)"/g)].map(
      (match) => match[1],
    );
    assert.deepEqual(rules.slice(0, 2), [
      'hostnossl all all all reject',
      'hostnossl replication all all reject',
    ]);
    assert.ok(rules.slice(2).every((rule) => rule.startsWith('hostssl ')));
    const replica = readFileSync(
      join(ROOT, 'backend/infra/emulator/postgres/replica-entrypoint.sh'),
      'utf8',
    );
    assert.match(
      replica,
      /sslmode=verify-full sslrootcert=\/emulator\/tls\/ca\.pem/,
    );
    assert.match(replica, /-c ssl=on/);
  });

  it('serves the Valkey cluster on its TLS port only, inside the cluster too', () => {
    const node = service('valkey-cluster-1');
    for (const flag of [
      "'--port',\n        '0'",
      "'--tls-port',\n        '6379'",
      "'--tls-cluster',\n        'yes'",
    ]) {
      assert.ok(node.includes(flag), flag);
    }
    for (const name of ['valkey-cluster-2', 'valkey-cluster-3']) {
      assert.ok(service(name).includes("'--port',\n        '0'"), name);
    }
    assert.match(
      readFileSync(
        join(ROOT, 'backend/infra/emulator/valkey/cluster-init.sh'),
        'utf8',
      ),
      /valkey-cli --tls --cacert \/emulator\/tls\/ca\.pem/,
    );
  });

  it('mounts the CA into the Lambda containers at the path the services trust', () => {
    const runtime = JSON.parse(
      readFileSync(join(ROOT, 'backend/infra/emulator/runtime.json'), 'utf8'),
    );

    assert.ok(
      full.includes(
        `LAMBDA_DOCKER_FLAGS: -v \${EMULATOR_TLS_DIR:?set by emulator-cli.ts}/ca.pem:${EmulatorCertificates.containerCa()}:ro`,
      ),
    );
    assert.equal(
      runtime.environment.NODE_EXTRA_CA_CERTS,
      EmulatorCertificates.containerCa(),
    );
  });
});

describe('ShellAssignments', () => {
  it('gives a shell eval every value byte for byte, JSON and quotes included', () => {
    const variables = {
      DB_INSTANCES:
        '{"main":{"primary":{"host":"127.0.0.1","port":15432},"replicas":[]}}',
      OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Basic%20cm9vdDpwYXNz',
      QUOTED: "it's $HOME and `date`",
    };
    const script = [
      ...ShellAssignments.lines(variables),
      'printf "%s\\n" "$DB_INSTANCES" "$OTEL_EXPORTER_OTLP_HEADERS" "$QUOTED"',
    ].join('\n');

    const printed = execFileSync('bash', ['-c', `eval "$(cat)"`], {
      input: script,
      encoding: 'utf8',
    });

    assert.deepEqual(printed.split('\n').slice(0, 3), Object.values(variables));
  });
});

describe('EmulatorRouter', () => {
  const router = new EmulatorRouter(new EmulatorEndpoints(ROOT));
  const config = router.config();
  const route = (signingName: string, path: string): string =>
    router
      .rules()
      .find(({ pattern }) => new RegExp(pattern).test(`${signingName} ${path}`))
      ?.emulator ?? router.endpoints.fallback;
  const mapEntries = (variable: string): [RegExp, string][] => {
    const block = config.split(`${variable} {`)[1].split('\n  }')[0];
    return [...block.matchAll(/^ {4}"~(\*?)(.+)" (\S+);$/gm)].map(
      ([, insensitive, pattern, value]) => [
        new RegExp(pattern, insensitive === '*' ? 'i' : ''),
        value,
      ],
    );
  };
  const signingNameOf = (authorization: string, args: string): string => {
    for (const [pattern] of mapEntries('$aws_service')) {
      const match = pattern.exec(`${authorization} ${args}`);
      if (match !== null) return match.groups!.header ?? match.groups!.query;
    }
    return '';
  };
  const upstreamUri = (signingName: string, host: string, uri: string) => {
    for (const [pattern, value] of mapEntries('$upstream_uri')) {
      const match = pattern.exec(`${signingName}|${host}|${uri}`);
      if (match !== null) {
        return value
          .replaceAll('"', '')
          .replace('$bucket', match.groups!.bucket)
          .replace('$rest', match.groups!.rest);
      }
    }
    return uri;
  };

  it('sends each service of endpoints.json to its emulator', () => {
    for (const [service, emulator] of Object.entries(
      router.endpoints.endpoints,
    )) {
      const { name, path } = EmulatorRouter.SIGNING[service];
      assert.equal(route(name, path ?? '/'), emulator, service);
    }
  });

  it('sends a service endpoints.json does not list to the fallback, never to AWS', () => {
    assert.equal(route('dynamodb', '/'), router.endpoints.fallback);
    assert.ok(config.includes(`default ${router.endpoints.fallback};`));
    assert.deepEqual(
      [...config.matchAll(/ \{ server ([^;]+); \}/g)].map(
        ([, target]) => target,
      ),
      ['localstack:4566', 'moto:5000'],
    );
    assert.deepEqual(
      [...config.matchAll(/proxy_pass ([^;]+);/g)].map(([, target]) => target),
      ['http://$emulator$upstream_uri'],
    );
  });

  it('sends an unsigned request to the emulator of S3', () => {
    assert.equal(route('', '/bucket/key'), router.endpoints.emulatorOf('s3'));
  });

  it('reads the signing name from the Authorization header and from a presigned query', () => {
    assert.equal(
      signingNameOf(
        'AWS4-HMAC-SHA256 Credential=test/20261207/us-east-1/sqs/aws4_request, SignedHeaders=host, Signature=abc',
        '',
      ),
      'sqs',
    );
    assert.equal(
      signingNameOf(
        '',
        'X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=test%2F20261207%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Signature=abc',
      ),
      's3',
    );
    assert.equal(signingNameOf('', 'list-type=2'), '');
  });

  it('rewrites a virtual-hosted S3 request to path style, but not an S3 Control one', () => {
    assert.equal(
      upstreamUri(
        's3',
        'files.localhost.localstack.cloud',
        '/report.csv?tagging',
      ),
      '/files/report.csv?tagging',
    );
    assert.equal(
      upstreamUri(
        's3',
        '000000000000.localhost.localstack.cloud',
        '/v20180820/tags/arn',
      ),
      '/v20180820/tags/arn',
    );
    assert.equal(upstreamUri('sqs', 'localhost.localstack.cloud', '/'), '/');
  });

  it('refuses a service without a signing name', () => {
    const endpoints = new EmulatorEndpoints(ROOT);
    endpoints.endpoints = { ...endpoints.endpoints, mystery: 'moto' };

    assert.throws(
      () => new EmulatorRouter(endpoints).rules(),
      /no signing name for mystery/,
    );
  });

  it('refuses one signing name for two emulators without a path', () => {
    const endpoints = new EmulatorEndpoints(ROOT);
    endpoints.endpoints = { ...endpoints.endpoints, sesv2: 'localstack' };
    const signing = EmulatorRouter.SIGNING.sesv2;
    EmulatorRouter.SIGNING.sesv2 = { name: 'ses' };
    endpoints.endpoints.ses = 'moto';

    try {
      assert.throws(
        () => new EmulatorRouter(endpoints).rules(),
        /ses signs services of two emulators/,
      );
    } finally {
      EmulatorRouter.SIGNING.sesv2 = signing;
    }
  });
});
