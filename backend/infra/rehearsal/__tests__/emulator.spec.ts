import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { rootCertificates } from 'node:tls';
import { fileURLToPath } from 'node:url';
import {
  ContainerEngine,
  EmulatorCertificates,
  EmulatorEndpoints,
  EmulatorRouter,
  EmulatorStack,
  EmulatorTlsProbe,
  ShellAssignments,
} from '../emulator.ts';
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

/** Fails `up -d` with each queued error output in turn, then answers like {@link FakeCommands}. */
class FailingStarts extends FakeCommands {
  failures: string[];

  constructor(failures: string[]) {
    super();
    this.failures = [...failures];
  }

  override run(
    command: string,
    args: string[],
    options: CommandOptions = {},
  ): CommandResult {
    const result = super.run(command, args, options);
    const failure = args.join(' ').endsWith(' up -d')
      ? this.failures.shift()
      : undefined;
    return failure === undefined
      ? result
      : { status: 1, stdout: '', stderr: failure };
  }
}

/** Records each wait without waiting. */
class RecordingSleeper {
  waits: number[] = [];

  sleep(ms: number) {
    this.waits.push(ms);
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
    env: { XDG_CONFIG_HOME: folder(), ...env },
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

  it('uses CONTAINER_ENGINE, then docker when it answers and is not Podman, then podman', () => {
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
    assert.equal(
      new ContainerEngine({
        runner: new FakeCommands([
          ['docker version', 0, 'Client: Podman Engine\nVersion: 5.4.2\n'],
        ]),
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

  it('starts again with a growing delay while a registry refuses a pull', () => {
    const commands = new FailingStarts([
      'toomanyrequests: Rate exceeded',
      'Get "https://registry-1.docker.io/v2/": net/http: TLS handshake timeout',
    ]);
    const sleeper = new RecordingSleeper();

    new EmulatorStack({
      root: ROOT,
      engine: new ContainerEngine({ runner: commands, env: {} }),
      runner: commands,
      sleeper,
      stateDir: folder(),
      log: () => {},
      env: { XDG_CONFIG_HOME: folder() },
      profile: undefined,
    }).up();

    assert.equal(
      commands.lines().filter((line) => line.endsWith(' up -d')).length,
      3,
    );
    assert.deepEqual(sleeper.waits.slice(0, 2), [
      EmulatorStack.START_DELAY_MS,
      EmulatorStack.START_DELAY_MS * 2,
    ]);
  });

  it('fails at once when the start fails for a reason other than a registry', () => {
    const commands = new FailingStarts([
      'service "moto" refers to undefined volume',
    ]);

    assert.throws(
      () => stackWith(commands).up(),
      /compose up -d failed after 1 attempts/,
    );
    assert.equal(
      commands.lines().filter((line) => line.endsWith(' up -d')).length,
      1,
    );
  });

  it('gives up after its last attempt while the registry keeps refusing', () => {
    const commands = new FailingStarts(
      Array.from(
        { length: EmulatorStack.START_ATTEMPTS },
        () => 'toomanyrequests: Rate exceeded',
      ),
    );

    assert.throws(
      () => stackWith(commands).up(),
      new RegExp(`failed after ${EmulatorStack.START_ATTEMPTS} attempts`),
    );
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

  it('lets Podman reach the ECR registry of the emulator over plain HTTP, through a drop-in of its own', () => {
    const config = folder();
    const podman = stackWith(new FakeCommands(), {
      CONTAINER_ENGINE: 'podman',
      XDG_CONFIG_HOME: config,
    });
    podman.up();
    const dropIn = join(
      config,
      'containers',
      'registries.conf.d',
      EmulatorStack.REGISTRY_DROP_IN,
    );
    assert.match(
      readFileSync(dropIn, 'utf8'),
      /\[\[registry\]\]\nlocation = "localhost:15000"\ninsecure = true\n/,
    );

    const docker = folder();
    stackWith(new FakeCommands(), {
      CONTAINER_ENGINE: 'docker',
      XDG_CONFIG_HOME: docker,
    }).up();
    assert.ok(!existsSync(join(docker, 'containers')));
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
      'ecr: ready',
      'serverlessrepo: ready',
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

  it('gives the full profile primary room for the connections of every service, and the replica as many', () => {
    const full = readFileSync(join(ROOT, EmulatorStack.FULL_COMPOSE), 'utf8');
    const replica = readFileSync(
      join(ROOT, 'backend/infra/emulator/postgres/replica-entrypoint.sh'),
      'utf8',
    );

    const primary = Number(/'max_connections=(\d+)'/.exec(full)?.[1]);
    assert.ok(
      primary >= 400,
      'each service connects straight to the primary, with no RDS Proxy to pool its connections',
    );
    assert.equal(
      Number(/-c max_connections=(\d+)/.exec(replica)?.[1]),
      primary,
      'a hot standby refuses to start with fewer connections than its primary',
    );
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

  it('keeps the full profile within 3 GB of memory, leaving the rest of 6 GB to the task containers', () => {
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
    assert.equal(
      Object.keys(effective).length,
      12,
      Object.keys(effective).join(),
    );
    assert.ok(
      Object.values(effective).reduce((sum, size) => sum + size, 0) <= 3 * 1024,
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
    assert.doesNotMatch(hcl, /default_tags/);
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

  it('writes a trust bundle of the public roots and the emulator CA, the CA last', () => {
    const stateDir = folder();
    const certificates = new EmulatorCertificates({
      stateDir,
      runner: new FakeCommands(),
    });
    const dir = join(stateDir, EmulatorCertificates.FOLDER);
    mkdirSync(dir, { recursive: true });
    const ca =
      '-----BEGIN CERTIFICATE-----\nemulator\n-----END CERTIFICATE-----';
    writeFileSync(join(dir, EmulatorCertificates.CA), `${ca}\n`);

    certificates.writeTrust();

    const bundle = readFileSync(join(dir, EmulatorCertificates.TRUST), 'utf8');
    assert.ok(bundle.startsWith(rootCertificates[0]));
    assert.ok(bundle.endsWith(`${ca}\n`));
    assert.equal(
      bundle.split('-----BEGIN CERTIFICATE-----').length - 1,
      rootCertificates.length + 1,
    );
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
    const lambdaBundle = /lambda\s*=\s*"([^"]+)"/.exec(
      readFileSync(
        join(ROOT, 'backend/infra/terraform/stacks/service-base/main.tf'),
        'utf8',
      ),
    )![1];

    assert.ok(
      full.includes(
        `LAMBDA_DOCKER_FLAGS: -v \${EMULATOR_TLS_DIR:?set by emulator-cli.ts}/ca.pem:${EmulatorCertificates.containerCa()}:ro`,
      ),
    );
    assert.ok(full.includes(`/ca.pem:${lambdaBundle}:ro`), lambdaBundle);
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
    const block = config.split(`${variable} {`)[1].split('\n}')[0];
    return [...block.matchAll(/^ {2}"~(\*?)(.+)" (\S+);$/gm)].map(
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
    const fallback = router.endpoints.emulators[router.endpoints.fallback];
    assert.ok(
      config.includes(`  default ${fallback.service}:${fallback.port};`),
    );
    const targets = [...mapEntries('$emulator').map(([, value]) => value)];
    targets.push(/ {2}default (\S+);/.exec(config.split('$emulator {')[1])![1]);
    assert.deepEqual([...new Set(targets)].sort(), [
      'localstack:4566',
      'moto:5000',
      'serverlessrepo:5100',
    ]);
    assert.deepEqual(
      [...config.matchAll(/proxy_pass ([^;]+);/g)].map(([, target]) => target),
      ['http://$emulator$upstream_uri'],
    );
    assert.match(config, /proxy_read_timeout 900s;/);
    assert.match(config, /^resolver \$\{NGINX_LOCAL_RESOLVERS\} /m);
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

const FAKE_ECS = {
  'fake_ecs.py': [
    'class Definition:',
    '    def __init__(self, arn, containers, memory="512", task_role_arn=None):',
    '        self.arn = arn',
    '        self.container_definitions = containers',
    '        self.memory = memory',
    '        self.task_role_arn = task_role_arn',
    'class Service:',
    '    def __init__(self, name, definition, desired):',
    '        self.name = name',
    '        self.arn = "arn:aws:ecs:us-east-1:000000000000:service/dev/" + name',
    '        self.cluster_name = "dev"',
    '        self.status = "ACTIVE"',
    '        self.task_definition = definition',
    '        self.desired_count = desired',
    '        self.load_balancers = []',
    'class Container:',
    '    def __init__(self):',
    '        self.exitCode = 0',
    '        self.last_status = "PENDING"',
    'class Task:',
    '    def __init__(self, id, definition, started_by=""):',
    '        self.id = id',
    '        self.task_arn = "arn:aws:ecs:us-east-1:000000000000:task/dev/" + id',
    '        self.task_definition_arn = definition',
    '        self.started_by = started_by',
    '        self.desired_status = "RUNNING"',
    '        self.last_status = "RUNNING"',
    '        self.stopped_reason = ""',
    '        self.containers = [Container()]',
    'class Backend:',
    '    account_id = "000000000000"',
    '    region_name = "us-east-1"',
    '    def __init__(self, definitions):',
    '        self.definitions = {item.arn: item for item in definitions}',
    '        self.services = {}',
    '        self.tasks = {"dev": {}}',
    '    def describe_task_definition(self, arn):',
    '        return self.definitions[arn]',
    'class Engine:',
    '    def __init__(self, unpullable=()):',
    '        self.containers_by_id = {}',
    '        self.pulled = []',
    '        self.unpullable = unpullable',
    '    def containers(self, label):',
    '        key, _, value = label.partition("=")',
    '        return [dict(item) for item in self.containers_by_id.values() if key in item["Labels"] and (not value or item["Labels"][key] == value)]',
    '    def pull(self, image):',
    '        if image in self.unpullable:',
    '            raise RuntimeError("the engine did not pull " + image)',
    '        self.pulled.append(image)',
    '    def run(self, name, spec):',
    '        id = "c" + str(len(self.pulled))',
    '        self.containers_by_id[id] = {"Id": id, "Names": ["/" + name], "State": "running", "Labels": spec["Labels"], "Spec": spec, "ExitCode": None}',
    '        return id',
    '    def inspect(self, id):',
    '        item = self.containers_by_id.get(id)',
    '        return item and {"State": {"Status": item["State"], "ExitCode": item["ExitCode"]}}',
    '    def address(self, id, network):',
    '        return "10.0.0." + id[1:] if id in self.containers_by_id and network == "nt-emulator" else None',
    '    def remove(self, id):',
    '        self.containers_by_id.pop(id, None)',
    '    def exit(self, name, code):',
    '        for item in self.containers_by_id.values():',
    '            if "/" + name in item["Names"]:',
    '                item["State"], item["ExitCode"] = "exited", code',
    '    def names(self):',
    '        return sorted(item["Names"][0][1:] for item in self.containers_by_id.values())',
    'class Secrets:',
    '    def value(self, value_from):',
    '        return "secret of " + value_from.split(":")[-1]',
    '    def role(self, role_arn, region, session_name):',
    '        return {"AWS_ACCESS_KEY_ID": "ASIA" + role_arn.split("/")[-1], "AWS_SECRET_ACCESS_KEY": "secret", "AWS_SESSION_TOKEN": session_name}',
  ].join('\n'),
};

describe('the emulator patches', () => {
  const PATCHES = join(ROOT, 'backend/infra/emulator/moto');
  const LOCALSTACK_PATCHES = join(ROOT, 'backend/infra/emulator/localstack');
  const SERVERLESSREPO = join(ROOT, 'backend/infra/emulator/serverlessrepo');

  const python = (
    fakes: Record<string, string>,
    script: string[],
    patches: string = PATCHES,
  ): string => {
    const fake = mkdtempSync(join(tmpdir(), 'nt-moto-'));
    try {
      for (const [path, source] of Object.entries(fakes)) {
        mkdirSync(join(fake, dirname(path)), { recursive: true });
        writeFileSync(join(fake, path), source);
      }
      for (const path of Object.keys(fakes)) {
        let folder = dirname(path);
        while (folder !== '.') {
          const init = join(fake, folder, '__init__.py');
          if (!existsSync(init)) writeFileSync(init, '');
          folder = dirname(folder);
        }
      }
      return execFileSync(
        'python3',
        [
          '-S',
          '-B',
          '-c',
          [
            'import sys',
            `sys.path[:0] = [${JSON.stringify(fake)}, ${JSON.stringify(patches)}]`,
            ...script,
          ].join('\n'),
        ],
        { encoding: 'utf8' },
      ).trim();
    } finally {
      rmSync(fake, { recursive: true, force: true });
    }
  };

  it('mounts each patch folder on the PYTHONPATH of its emulator, and sitecustomize installs every patch in it', () => {
    const compose = readFileSync(join(ROOT, EmulatorStack.COMPOSE), 'utf8');
    for (const [service, next, folder] of [
      ['moto', 'postgres', PATCHES],
      ['localstack', 'moto', LOCALSTACK_PATCHES],
    ]) {
      const block = compose.slice(
        compose.indexOf(`\n  ${service}:`),
        compose.indexOf(`\n  ${next}:`),
      );
      assert.match(
        block,
        new RegExp(`PYTHONPATH: /emulator/${service}(:\\S+)?$`, 'm'),
      );
      assert.match(
        block,
        new RegExp(`- \\./${service}:/emulator/${service}:ro$`, 'm'),
      );

      const entry = readFileSync(join(folder, 'sitecustomize.py'), 'utf8');
      const modules = readdirSync(folder)
        .filter((name) => name.endsWith('.py') && name !== 'sitecustomize.py')
        .map((name) => name.slice(0, -'.py'.length));
      const installed = /for patch in \(([^)]*)\):\n\s+patch\.install\(\)/
        .exec(entry)![1]
        .split(',')
        .map((name) => name.trim());
      for (const module of modules) {
        const imported = new RegExp(
          `^\\s*from ${module} import (\\([^)]*\\)|.+)$`,
          'm',
        ).exec(entry);
        assert.ok(imported, `${service} sitecustomize.py imports ${module}`);
        for (const name of imported[1]
          .replace(/[()]/g, '')
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== '')) {
          assert.ok(
            installed.includes(name),
            `${service} sitecustomize.py installs ${name}`,
          );
        }
      }
    }
  });

  it('skips the LocalStack patches in a Python process without LocalStack', () => {
    assert.equal(
      python(
        {},
        ['import sitecustomize', 'print("started")'],
        LOCALSTACK_PATCHES,
      ),
      'started',
    );
  });

  it('serializes only the members a shape declares in a LocalStack CBOR response', () => {
    const printed = python(
      {
        'localstack/aws/protocol/serializer.py': [
          'class BaseCBORResponseSerializer:',
          '    def _serialize_type_structure(self, serialized, value, shape, name=None, shape_members=None):',
          '        members = shape_members or shape.members',
          '        for key in value:',
          '            members[key]',
          '            serialized.append(key)',
        ].join('\n'),
      },
      [
        'from cbor_undeclared_members import CborUndeclaredMembers',
        'CborUndeclaredMembers.install()',
        'from localstack.aws.protocol.serializer import BaseCBORResponseSerializer',
        'class Shape:',
        '    members = {"AlarmName": None, "AlarmArn": None}',
        'out = []',
        'BaseCBORResponseSerializer()._serialize_type_structure(out, {"AlarmName": "a", "AlarmArn": "arn", "Tags": []}, Shape())',
        'print(out)',
        'out = []',
        'BaseCBORResponseSerializer()._serialize_type_structure(out, {"Code": "x", "Extra": 1}, Shape(), shape_members={"Code": None, "Extra": None})',
        'print(out)',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "['AlarmName', 'AlarmArn']",
      "['Code', 'Extra']",
    ]);
  });

  it('tags a LocalStack CloudWatch alarm with the tags it was put with, keeping the handler markers', () => {
    const printed = python(
      {
        'localstack/services/cloudwatch/provider_v2.py': [
          'import functools',
          'def handler(operation):',
          '    def wrapper(fn):',
          '        @functools.wraps(fn)',
          '        def marker(*args, **kwargs):',
          '            return fn(*args, **kwargs)',
          '        marker.operation = operation',
          '        return marker',
          '    return wrapper',
          'class Alarm:',
          '    def __init__(self, request):',
          '        self.alarm = {"AlarmName": request["AlarmName"], "AlarmArn": "arn:alarm:" + request["AlarmName"]}',
          'class Tags:',
          '    def __init__(self):',
          '        self.tags = {}',
          '    def tag_resource(self, arn, tags):',
          '        self.tags[arn] = tags',
          'class Store:',
          '    def __init__(self):',
          '        self.alarms = {}',
          '        self.TAGS = Tags()',
          'class CloudwatchProvider:',
          '    def __init__(self):',
          '        self.store = Store()',
          '    def get_store(self, account_id, region):',
          '        return self.store',
          '    @handler("PutMetricAlarm")',
          '    def put_metric_alarm(self, context, request):',
          '        alarm = Alarm(request)',
          '        self.store.alarms[alarm.alarm["AlarmArn"]] = alarm',
          '    @handler("PutCompositeAlarm")',
          '    def put_composite_alarm(self, context, request):',
          '        alarm = Alarm(request)',
          '        self.store.alarms[alarm.alarm["AlarmArn"]] = alarm',
        ].join('\n'),
      },
      [
        'from cloudwatch_alarm_tags import CloudWatchAlarmTags',
        'CloudWatchAlarmTags.install()',
        'from localstack.services.cloudwatch.provider_v2 import CloudwatchProvider',
        'class Context:',
        '    account_id = "000000000000"',
        '    region = "us-east-1"',
        'provider = CloudwatchProvider()',
        'provider.put_metric_alarm(Context(), {"AlarmName": "dlq", "Tags": [{"Key": "Stack", "Value": "messaging"}]})',
        'provider.put_composite_alarm(Context(), {"AlarmName": "any"})',
        'print(provider.store.TAGS.tags)',
        'print(CloudwatchProvider.put_metric_alarm.operation, CloudwatchProvider.put_composite_alarm.operation)',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "{'arn:alarm:dlq': [{'Key': 'Stack', 'Value': 'messaging'}]}",
      'PutMetricAlarm PutCompositeAlarm',
    ]);
  });

  it('gives each Moto DB instance its own resource id, so the provider reads back a second instance', () => {
    const ids = python(
      {
        'moto/rds/models.py': [
          'class DBInstance:',
          '    def __init__(self, backend, db_instance_identifier):',
          '        self.db_instance_identifier = db_instance_identifier',
          '        self.dbi_resource_id = "db-M5ENSHXFPU6XHZ4G4ZEI5QIO2U"',
        ].join('\n'),
      },
      [
        'from rds_resource_ids import UniqueDbiResourceIds',
        'UniqueDbiResourceIds.install()',
        'from moto.rds.models import DBInstance',
        'names = ["node-template-dev-postgres", "node-template-staging-postgres", "node-template-dev-postgres"]',
        'print(" ".join(DBInstance(None, name).dbi_resource_id for name in names))',
      ],
    ).split(' ');

    assert.equal(ids.length, 3);
    assert.notEqual(ids[0], ids[1]);
    assert.equal(ids[0], ids[2]);
    for (const id of ids) {
      assert.match(id, /^db-[0-9A-Z]{26}$/);
    }
  });

  it('stores an EFS backup policy and reads it back, ENABLED or DISABLED, as EFS does', () => {
    const printed = python(
      {
        'moto/efs/models.py': [
          'class FileSystem:',
          '    def __init__(self, backup):',
          '        self._backup = backup',
          '    @property',
          '    def backup_policy(self):',
          '        return {"Status": "ENABLED"} if self._backup else None',
          'class EFSBackend:',
          '    def __init__(self):',
          '        self.file_systems_by_id = {"fs-1": FileSystem(False), "fs-2": FileSystem(True)}',
        ].join('\n'),
        'moto/efs/responses.py': [
          'class EFSResponse:',
          '    def __init__(self, backend, params):',
          '        self.efs_backend = backend',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params[name]',
        ].join('\n'),
      },
      [
        'from efs_backup_policies import EfsBackupPolicies',
        'EfsBackupPolicies.install()',
        'from moto.efs.models import EFSBackend',
        'from moto.efs.responses import EFSResponse',
        'backend = EFSBackend()',
        'print(backend.file_systems_by_id["fs-1"].backup_policy, backend.file_systems_by_id["fs-2"].backup_policy)',
        'put = lambda fs, status: EFSResponse(backend, {"FileSystemId": fs, "BackupPolicy": {"Status": status}}).put_backup_policy()',
        'print(put("fs-1", "ENABLED")[0])',
        'print(put("fs-2", "DISABLED")[0])',
        'print(backend.file_systems_by_id["fs-1"].backup_policy, backend.file_systems_by_id["fs-2"].backup_policy)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "None {'Status': 'ENABLED'}",
      '{"BackupPolicy": {"Status": "ENABLED"}}',
      '{"BackupPolicy": {"Status": "DISABLED"}}',
      "{'Status': 'ENABLED'} {'Status': 'DISABLED'}",
    ]);
  });

  it('answers SendingEnabled of an SES v2 configuration set as a boolean, true when none was given', () => {
    const printed = python(
      {
        'moto/ses/models.py': [
          'class ConfigurationSet:',
          '    def __init__(self, sending_options):',
          '        self.enabled = sending_options or {}',
          '    def to_dict_v2(self):',
          '        return {"ConfigurationSetName": "set", "SendingOptions": {"SendingEnabled": self.enabled}}',
        ].join('\n'),
      },
      [
        'import json',
        'from sesv2 import SesV2ConfigurationSets',
        'SesV2ConfigurationSets.install()',
        'from moto.ses.models import ConfigurationSet',
        'for given in (None, {"SendingEnabled": False}, {"SendingEnabled": True}, True):',
        '    print(json.dumps(ConfigurationSet(given).to_dict_v2()["SendingOptions"]))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{"SendingEnabled": true}',
      '{"SendingEnabled": false}',
      '{"SendingEnabled": true}',
      '{"SendingEnabled": true}',
    ]);
  });

  it('gives an Easy DKIM domain three stable tokens and its key time in epoch seconds, as SES v2 answers them', () => {
    const printed = python(
      {
        'moto/ses/models.py': [
          'class EmailIdentity:',
          '    def __init__(self, name, origin):',
          '        self.email_identity = name',
          '        self.identity_type = "EMAIL_ADDRESS" if "@" in name else "DOMAIN"',
          '        self.dkim_attributes = {"SigningAttributesOrigin": origin}',
          '        if origin == "AWS_SES":',
          '            self.dkim_attributes["LastKeyGenerationTimestamp"] = "2026-12-07T15:19:27.955Z"',
        ].join('\n'),
      },
      [
        'import json',
        'from sesv2 import SesV2Dkim',
        'SesV2Dkim.install()',
        'from moto.ses.models import EmailIdentity',
        'first = EmailIdentity("dev.example.com", "AWS_SES").dkim_attributes',
        'print(json.dumps(first))',
        'print(EmailIdentity("dev.example.com", "AWS_SES").dkim_attributes["Tokens"] == first["Tokens"])',
        'print(json.dumps(EmailIdentity("ops@example.com", "AWS_SES").dkim_attributes.get("Tokens")))',
        'print(json.dumps(EmailIdentity("other.example.com", "EXTERNAL").dkim_attributes))',
      ],
    ).split('\n');
    const first = JSON.parse(printed[0]);

    assert.equal(first.LastKeyGenerationTimestamp, 1796656767.955);
    assert.equal(first.Tokens.length, 3);
    for (const token of first.Tokens) assert.match(token, /^[0-9a-f]{32}$/);
    assert.equal(new Set(first.Tokens).size, 3);
    assert.deepEqual(printed.slice(1), [
      'True',
      'null',
      '{"SigningAttributesOrigin": "EXTERNAL"}',
    ]);
  });

  it('stores the MAIL FROM attributes of an email identity and reports them with the identity', () => {
    const printed = python(
      {
        'moto/ses/models.py': [
          'class EmailIdentity:',
          '    @property',
          '    def get_response_object(self):',
          '        return {"IdentityType": "DOMAIN"}',
        ].join('\n'),
        'moto/sesv2/responses.py': [
          'class SESV2Response:',
          '    def __init__(self, backend, path, params):',
          '        self.sesv2_backend = backend',
          '        self.path = path',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
        ].join('\n'),
      },
      [
        'import json',
        'from sesv2 import SesV2MailFrom',
        'SesV2MailFrom.install()',
        'from moto.ses.models import EmailIdentity',
        'from moto.sesv2.responses import SESV2Response',
        'identity = EmailIdentity()',
        'class Backend:',
        '    def get_email_identity(self, email_identity):',
        '        assert email_identity == "dev.example.com"',
        '        return identity',
        'print(json.dumps(identity.get_response_object))',
        'SESV2Response(Backend(), "/v2/email/identities/dev.example.com/mail-from", {"MailFromDomain": "mail.dev.example.com"}).put_email_identity_mail_from_attributes()',
        'print(json.dumps(identity.get_response_object))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{"IdentityType": "DOMAIN"}',
      '{"IdentityType": "DOMAIN", "MailFromAttributes": {"MailFromDomain": "mail.dev.example.com", "MailFromDomainStatus": "SUCCESS", "BehaviorOnMxFailure": "USE_DEFAULT_VALUE"}}',
    ]);
  });

  it('adds the server routes of the SES v2 operations it adds, which the catch-all route of Moto does not reach', () => {
    const printed = python(
      {
        'moto/sesv2/urls.py': 'url_paths = {"{0}/v2/.*$": "dispatch"}',
        'moto/sesv2/responses.py': [
          'class SESV2Response:',
          '    dispatch = "dispatch"',
        ].join('\n'),
      },
      [
        'from sesv2 import SesV2Routes',
        'SesV2Routes.install()',
        'from moto.sesv2 import urls',
        'print("\\n".join(sorted(urls.url_paths)))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{0}/v2/.*$',
      '{0}/v2/email/configuration-sets/(?P<ConfigurationSetName>[^/]+)/event-destinations$',
      '{0}/v2/email/configuration-sets/(?P<ConfigurationSetName>[^/]+)/event-destinations/(?P<EventDestinationName>[^/]+)$',
      '{0}/v2/email/identities/(?P<EmailIdentity>[^/]+)/mail-from$',
    ]);
  });

  it('stores the event destinations of an SES v2 configuration set and reads, updates and deletes them', () => {
    const printed = python(
      {
        'moto/sesv2/responses.py': [
          'class SESV2Response:',
          '    def __init__(self, backend, path, params=None):',
          '        self.sesv2_backend = backend',
          '        self.path = path',
          '        self.params = params or {}',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
        ].join('\n'),
      },
      [
        'import json',
        'from sesv2 import SesV2EventDestinations',
        'SesV2EventDestinations.install()',
        'from moto.sesv2.responses import SESV2Response',
        'class Backend:',
        '    def get_configuration_set(self, configuration_set_name):',
        '        if configuration_set_name != "tracked":',
        '            raise LookupError(configuration_set_name)',
        'backend = Backend()',
        'base = "/v2/email/configuration-sets/tracked/event-destinations"',
        'call = lambda op, path, params=None: getattr(SESV2Response(backend, path, params), op)()',
        'sns = {"Enabled": True, "MatchingEventTypes": ["BOUNCE"], "SnsDestination": {"TopicArn": "arn:topic"}}',
        'call("create_configuration_set_event_destination", base, {"EventDestinationName": "sns-events", "EventDestination": sns})',
        'print(call("get_configuration_set_event_destinations", base))',
        'call("update_configuration_set_event_destination", base + "/sns-events", {"EventDestination": {**sns, "Enabled": False}})',
        'print(json.loads(call("get_configuration_set_event_destinations", base))["EventDestinations"][0]["Enabled"])',
        'call("delete_configuration_set_event_destination", base + "/sns-events")',
        'print(call("get_configuration_set_event_destinations", base))',
        'try:',
        '    call("get_configuration_set_event_destinations", "/v2/email/configuration-sets/missing/event-destinations")',
        'except LookupError:',
        '    print("missing")',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{"EventDestinations": [{"Name": "sns-events", "Enabled": true, "MatchingEventTypes": ["BOUNCE"], "SnsDestination": {"TopicArn": "arn:topic"}}]}',
      'False',
      '{"EventDestinations": []}',
      'missing',
    ]);
  });

  it('reads back the description of a security group rule whatever it names: a range, a group or a prefix list', () => {
    const printed = python(
      {
        'moto/ec2/models/security_groups.py': [
          'class SecurityGroupRule:',
          '    def __init__(self, backend, protocol, group_id, from_port, to_port, ip_range, source_group, prefix_list_id, is_egress=True, tags=None):',
          '        self.ip_range = ip_range or {}',
          '        self.source_group = source_group or {}',
          '        self.prefix_list_id = prefix_list_id["PrefixListId"] if prefix_list_id else None',
          '    @property',
          '    def description(self):',
          '        return self.ip_range.get("Description")',
        ].join('\n'),
      },
      [
        'from ec2_security_group_rules import SecurityGroupRuleDescriptions',
        'SecurityGroupRuleDescriptions.install()',
        'from moto.ec2.models.security_groups import SecurityGroupRule',
        'rule = lambda ip, group, prefix: SecurityGroupRule(None, "tcp", "sg-1", 443, 443, ip, group, prefix, is_egress=False)',
        'print(rule({"CidrIp": "10.0.0.0/16", "Description": "range"}, None, None).description)',
        'print(rule(None, {"GroupId": "sg-2", "Description": "group"}, None).description)',
        'print(rule(None, None, {"PrefixListId": "pl-1", "Description": "prefix list"}).description)',
        'print(rule(None, {"GroupId": "sg-2"}, None).description)',
      ],
    ).split('\n');

    assert.deepEqual(printed, ['range', 'group', 'prefix list', 'None']);
  });

  it('leaves out the configuration set options that were not given, as SES v2 does', () => {
    const printed = python(
      {
        'moto/ses/models.py': [
          'class ConfigurationSet:',
          '    def __init__(self, delivery):',
          '        self.enabled = {}',
          '        self.delivery = delivery',
          '    def to_dict_v2(self):',
          '        return {"ConfigurationSetName": "set", "SendingOptions": {}, "TrackingOptions": {}, "DeliveryOptions": self.delivery, "VdmOptions": {}, "Tags": []}',
        ].join('\n'),
      },
      [
        'import json',
        'from sesv2 import SesV2ConfigurationSets',
        'SesV2ConfigurationSets.install()',
        'from moto.ses.models import ConfigurationSet',
        'print(json.dumps(ConfigurationSet({"TlsPolicy": "REQUIRE"}).to_dict_v2()))',
      ],
    );

    assert.equal(
      printed,
      '{"ConfigurationSetName": "set", "SendingOptions": {"SendingEnabled": true}, "DeliveryOptions": {"TlsPolicy": "REQUIRE"}, "Tags": []}',
    );
  });

  it('keeps the tags of an email identity under the identity ARN the provider lists them by', () => {
    const printed = python(
      {
        'moto/sesv2/models.py': [
          'def get_arn(backend, service, resource):',
          '    return f"arn:aws:{service}:us-east-1:000000000000:{resource}"',
          'class Tagger:',
          '    def __init__(self):',
          '        self.tags = {}',
          '    def tag_resource(self, arn, tags):',
          '        self.tags[arn] = tags',
          'class Core:',
          '    def __init__(self):',
          '        self.tagger = Tagger()',
          'class SESV2Backend:',
          '    def __init__(self):',
          '        self.core_backend = Core()',
          '    def create_email_identity(self, email_identity, tags, dkim_signing_attributes, configuration_set_name):',
          '        if tags:',
          '            self.core_backend.tagger.tag_resource(get_arn(self, "ses", f"email-identity/{email_identity}"), tags)',
          '        return email_identity',
        ].join('\n'),
      },
      [
        'from sesv2 import SesV2IdentityTags',
        'SesV2IdentityTags.install()',
        'from moto.sesv2.models import SESV2Backend',
        'backend = SESV2Backend()',
        'backend.create_email_identity("dev.example.com", [{"Key": "Stack", "Value": "platform"}], None, None)',
        'backend.create_email_identity("other.example.com", None, None, None)',
        'print("\\n".join(sorted(backend.core_backend.tagger.tags)))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'arn:aws:ses:us-east-1:000000000000:email-identity/dev.example.com',
      'arn:aws:ses:us-east-1:000000000000:identity/dev.example.com',
    ]);
  });

  it('keeps the ECS service settings Moto drops, and reports no launch type for a capacity provider strategy', () => {
    const printed = python(
      {
        'moto/ecs/responses.py': [
          'class Service:',
          '    def __init__(self):',
          '        self.launch_type = "EC2"',
          'class Result:',
          '    def __init__(self, result):',
          '        self.result = result',
          'class EC2ContainerServiceResponse:',
          '    def __init__(self, params):',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def create_service(self):',
          '        return Result({"service": Service()})',
          '    def update_service(self):',
          '        return Result({"service": Service()})',
        ].join('\n'),
      },
      [
        'from ecs_services import EcsServiceSettings',
        'EcsServiceSettings.install()',
        'from moto.ecs.responses import EC2ContainerServiceResponse',
        'strategy = [{"capacityProvider": "FARGATE_SPOT", "weight": 1}]',
        'given = {"capacityProviderStrategy": strategy, "enableExecuteCommand": False, "healthCheckGracePeriodSeconds": 120}',
        'for op in ("create_service", "update_service"):',
        '    service = getattr(EC2ContainerServiceResponse(given), op)().result["service"]',
        '    print(service.capacity_provider_strategy == strategy, service.enable_execute_command, service.health_check_grace_period_seconds, service.launch_type)',
        'plain = EC2ContainerServiceResponse({"enableExecuteCommand": True}).create_service().result["service"]',
        'print(hasattr(plain, "capacity_provider_strategy"), plain.enable_execute_command, plain.launch_type)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'True False 120 None',
      'True False 120 None',
      'False True EC2',
    ]);
  });

  it('deletes an SES receipt rule from its rule set, and refuses a rule set that is not there', () => {
    const printed = python(
      {
        'moto/core/responses.py': 'class EmptyResult:\n    pass',
        'moto/ses/exceptions.py':
          'class RuleSetDoesNotExist(Exception):\n    pass',
        'moto/ses/models.py': [
          'class RuleSet:',
          '    def __init__(self):',
          '        self.rules = [{"Name": "to-queue"}, {"Name": "other"}]',
          'class SESBackend:',
          '    def __init__(self):',
          '        self.receipt_rule_set = {"inbox": RuleSet()}',
        ].join('\n'),
        'moto/ses/responses.py': [
          'class EmailResponse:',
          '    def __init__(self, backend, params):',
          '        self.backend = backend',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params[name]',
        ].join('\n'),
      },
      [
        'from ses import SesReceiptRuleDeletes',
        'SesReceiptRuleDeletes.install()',
        'from moto.ses.exceptions import RuleSetDoesNotExist',
        'from moto.ses.models import SESBackend',
        'from moto.ses.responses import EmailResponse',
        'backend = SESBackend()',
        'result = EmailResponse(backend, {"RuleSetName": "inbox", "RuleName": "to-queue"}).delete_receipt_rule()',
        'print(type(result).__name__, backend.receipt_rule_set["inbox"].rules)',
        'EmailResponse(backend, {"RuleSetName": "inbox", "RuleName": "missing"}).delete_receipt_rule()',
        'print(backend.receipt_rule_set["inbox"].rules)',
        'try:',
        '    EmailResponse(backend, {"RuleSetName": "gone", "RuleName": "x"}).delete_receipt_rule()',
        'except RuleSetDoesNotExist:',
        '    print("no rule set")',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "EmptyResult [{'Name': 'other'}]",
      "[{'Name': 'other'}]",
      'no rule set',
    ]);
  });

  it('publishes the Received notification of SES to the SNS action of each rule of the active rule set that covers a recipient', () => {
    const printed = python(
      {
        'boto3.py': [
          'PUBLISHED = []',
          'class Sns:',
          '    def __init__(self, **options):',
          '        self.options = options',
          '    def publish(self, **request):',
          '        PUBLISHED.append((self.options["aws_access_key_id"] + "/" + self.options["region_name"], self.options["endpoint_url"], request))',
          'def client(service, **options):',
          '    return Sns(**options)',
        ].join('\n'),
        'moto/ses/models.py': [
          'class Message:',
          '    def __init__(self, id):',
          '        self.id = id',
          'class RawMessage:',
          '    def __init__(self, id, source, destinations):',
          '        self.id, self.source, self.destinations = id, source, destinations',
          'class RuleSet:',
          '    def __init__(self, active, rules):',
          '        self.is_active, self.rules = active, rules',
          'class SESBackend:',
          '    account_id = "123456789012"',
          '    region_name = "us-east-1"',
          '    def __init__(self, rule_sets):',
          '        self.receipt_rule_set = rule_sets',
          '    def send_email(self, source, subject, body, destinations):',
          '        return Message("m-1")',
          '    def send_raw_email(self, source, destinations, raw_data):',
          '        return RawMessage("m-2", "app@mail.test", destinations)',
        ].join('\n'),
        'moto/sesv2/responses.py': [
          'class SESV2Response:',
          '    def __init__(self, backend, body):',
          '        self.backend, self.body = backend, body',
          '    def send_email(self):',
          '        import json',
          '        params = json.loads(self.body)',
          '        simple = params["Content"]["Simple"]',
          '        return self.backend.send_email(params["FromEmailAddress"], simple["Subject"]["Data"], simple["Body"]["Html"]["Data"], params["Destination"])',
        ].join('\n'),
      },
      [
        'import base64, json, os',
        'os.environ["EMULATOR_AWS_ENDPOINT"] = "http://aws:4566"',
        'from ses_receiving import SesReceiving',
        'SesReceiving.install()',
        'import boto3',
        'from moto.ses.models import RuleSet, SESBackend',
        'from moto.sesv2.responses import SESV2Response',
        'topic = "arn:aws:sns:eu-west-1:222222222222:inbox"',
        'rule = lambda name, enabled, recipients, encoding: {"Name": name, "Enabled": enabled, "Recipients": recipients, "Actions": [{"SNSAction": {"TopicArn": topic, "Encoding": encoding}}]}',
        'backend = SESBackend({',
        '    "old": RuleSet(False, [rule("any", "true", [], "UTF-8")]),',
        '    "inbox": RuleSet(True, [rule("off", "false", ["inbox.test"], "UTF-8"), rule("to-queue", "true", ["inbox.test"], "UTF-8"), rule("sub", "true", [".inbox.test"], "Base64")]),',
        '})',
        'body = {"FromEmailAddress": "app@mail.test", "Destination": {"ToAddresses": ["smoke+1@inbox.test", "x@other.test"]}, "Content": {"Simple": {"Subject": {"Data": "Your code ✓"}, "Body": {"Text": {"Data": "code 123456"}, "Html": {"Data": "<b>code 123456</b>"}}}}}',
        'SESV2Response(backend, json.dumps(body)).send_email()',
        'backend.send_raw_email(None, ["a@eu.inbox.test", "b@nowhere.test"], "From: app@mail.test\\nTo: a@eu.inbox.test\\nSubject: raw\\n\\nhello")',
        'for account, endpoint, request in boto3.PUBLISHED:',
        '    note = json.loads(request["Message"])',
        '    content = note["content"] if note["receipt"]["action"]["encoding"] == "UTF8" else base64.b64decode(note["content"]).decode()',
        '    print(account, endpoint, request["TopicArn"] == topic, request["Subject"], note["notificationType"], note["mail"]["destination"], note["receipt"]["recipients"], note["mail"]["commonHeaders"]["subject"], note["receipt"]["action"]["encoding"], "code 123456" in content and "text/plain" in content and "text/html" in content, "hello" in content)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "222222222222/eu-west-1 http://aws:4566 True Amazon SES Email Receipt Notification Received ['smoke+1@inbox.test', 'x@other.test'] ['smoke+1@inbox.test'] Your code ✓ UTF8 True False",
      "222222222222/eu-west-1 http://aws:4566 True Amazon SES Email Receipt Notification Received ['a@eu.inbox.test', 'b@nowhere.test'] ['a@eu.inbox.test'] raw BASE64 False True",
    ]);
  });

  it('accepts the exclamation mark of managed secret names in LocalStack, and still refuses other characters', () => {
    const printed = python(
      {
        'localstack/services/secretsmanager/provider.py': [
          'import re',
          'class SecretsmanagerProvider:',
          '    @staticmethod',
          '    def _validate_secret_id(secret_id):',
          '        return bool(re.match(r"^[A-Za-z0-9/_+=.@-]+\\Z", secret_id))',
        ].join('\n'),
      },
      [
        'from secretsmanager_managed_names import SecretsManagerManagedNames',
        'SecretsManagerManagedNames.install()',
        'from localstack.services.secretsmanager.provider import SecretsmanagerProvider',
        'print([SecretsmanagerProvider._validate_secret_id(name) for name in ("rds!db-0123abcd", "dev/tasks-db", "bad name", "bad#name")])',
      ],
      LOCALSTACK_PATCHES,
    );

    assert.equal(printed, '[True, True, False, False]');
  });

  it('keeps the KMS key of a LocalStack function and answers it with its configuration', () => {
    const printed = python(
      {
        'localstack/services/lambda_/api_utils.py': [
          'def map_config_out(version, return_qualified_arn=False):',
          '    return {"FunctionName": version.id.function_name}',
        ].join('\n'),
        'localstack/services/lambda_/provider.py': [
          'class LambdaProvider:',
          '    def create_function(self, context, request):',
          '        return "created"',
          '    def update_function_configuration(self, context, request):',
          '        return "updated"',
          '    def delete_function(self, context, function_name, qualifier=None, **kwargs):',
          '        return "deleted"',
        ].join('\n'),
      },
      [
        'from lambda_kms_keys import LambdaKmsKeys',
        'LambdaKmsKeys.install()',
        'from localstack.services.lambda_ import api_utils',
        'from localstack.services.lambda_.provider import LambdaProvider',
        'class Context:',
        '    account_id = "000000000000"',
        '    region = "us-east-1"',
        'class Id:',
        '    account = "000000000000"',
        '    region = "us-east-1"',
        '    function_name = "dev-tasks-api"',
        'class Version:',
        '    id = Id()',
        'provider = LambdaProvider()',
        'print(provider.create_function(Context(), {"FunctionName": "dev-tasks-api", "KMSKeyArn": "arn:key"}), api_utils.map_config_out(Version()))',
        'provider.update_function_configuration(Context(), {"FunctionName": "arn:aws:lambda:us-east-1:000000000000:function:dev-tasks-api", "KMSKeyArn": ""})',
        'print(api_utils.map_config_out(Version()))',
        'provider.create_function(Context(), {"FunctionName": "dev-tasks-api", "KMSKeyArn": "arn:key2"})',
        'provider.delete_function(Context(), "dev-tasks-api")',
        'print(api_utils.map_config_out(Version()))',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "created {'FunctionName': 'dev-tasks-api', 'KMSKeyArn': 'arn:key'}",
      "{'FunctionName': 'dev-tasks-api'}",
      "{'FunctionName': 'dev-tasks-api'}",
    ]);
  });

  it('points the AWS SDK of each LocalStack function at the router of the emulator', () => {
    const fakes = {
      'localstack/services/lambda_/invocation/execution_environment.py': [
        'class ExecutionEnvironment:',
        '    def get_environment_variables(self):',
        '        return {"AWS_REGION": "us-east-1", "AWS_ENDPOINT_URL": "http://172.18.0.2:4566"}',
      ].join('\n'),
    };
    const script = (endpoint: string): string[] => [
      'import os',
      endpoint
        ? `os.environ["EMULATOR_LAMBDA_AWS_ENDPOINT"] = "${endpoint}"`
        : 'pass',
      'from lambda_aws_endpoint import LambdaAwsEndpoint',
      'LambdaAwsEndpoint.install()',
      'from localstack.services.lambda_.invocation.execution_environment import ExecutionEnvironment',
      'print(ExecutionEnvironment().get_environment_variables())',
    ];

    assert.equal(
      python(fakes, script('http://aws:4566'), LOCALSTACK_PATCHES),
      "{'AWS_REGION': 'us-east-1', 'AWS_ENDPOINT_URL': 'http://aws:4566'}",
    );
    assert.equal(
      python(fakes, script(''), LOCALSTACK_PATCHES),
      "{'AWS_REGION': 'us-east-1', 'AWS_ENDPOINT_URL': 'http://172.18.0.2:4566'}",
    );
  });

  it('starts a LocalStack function on the runtime image the engine holds, and pulls only a missing one', () => {
    const printed = python(
      {
        'localstack/services/lambda_/invocation/docker_runtime_executor.py': [
          'PULLED_IMAGES = set()',
          'PULLS = []',
          'class Client:',
          '    held = {"public.ecr.aws/lambda/python:3.13"}',
          '    def inspect_image(self, image, pull=True):',
          '        if pull or image not in self.held:',
          '            raise LookupError(image)',
          '        return {}',
          'CONTAINER_CLIENT = Client()',
          'def _ensure_runtime_image_present(image, platform):',
          '    PULLS.append(image)',
          '    PULLED_IMAGES.add((image, platform))',
          'def prepare_version(image):',
          '    _ensure_runtime_image_present(image, "linux/arm64")',
        ].join('\n'),
      },
      [
        'from lambda_runtime_images import LambdaRuntimeImages',
        'LambdaRuntimeImages.install()',
        'from localstack.services.lambda_.invocation import docker_runtime_executor as executor',
        'executor.prepare_version("public.ecr.aws/lambda/python:3.13")',
        'executor.prepare_version("public.ecr.aws/lambda/nodejs:24")',
        'executor.prepare_version("public.ecr.aws/lambda/nodejs:24")',
        'print(executor.PULLS, sorted(image for image, _ in executor.PULLED_IMAGES))',
      ],
      LOCALSTACK_PATCHES,
    );

    assert.equal(
      printed,
      "['public.ecr.aws/lambda/nodejs:24'] ['public.ecr.aws/lambda/nodejs:24', 'public.ecr.aws/lambda/python:3.13']",
    );
  });

  it('gives each LocalStack function container the DNS of the emulator, as a function in a VPC gets the resolver of its VPC', () => {
    const fakes = {
      'localstack/services/lambda_/hooks.py': [
        'class Spec:',
        '    def __init__(self):',
        '        self.seen = []',
        '    def run(self, config, version):',
        '        self.seen.append((config.dns, version))',
        'start_docker_executor = Spec()',
      ].join('\n'),
    };
    const script = (environ: string) => [
      'import os',
      ...(environ
        ? [
            `os.environ["EMULATOR_LAMBDA_DNS_HOST"] = ${JSON.stringify(environ)}`,
          ]
        : []),
      'from localstack.services.lambda_ import hooks',
      'spec = hooks.start_docker_executor',
      'from lambda_dns import LambdaDns',
      'LambdaDns.install()',
      'class Config:',
      '    dns = "10.0.0.2"',
      'config = Config()',
      'hooks.start_docker_executor.run(config, "v1")',
      'print(config.dns, spec.seen)',
    ];

    assert.equal(
      python(fakes, script('localhost'), LOCALSTACK_PATCHES),
      "127.0.0.1 [('127.0.0.1', 'v1')]",
    );
    assert.equal(
      python(fakes, script('no-such-host.invalid'), LOCALSTACK_PATCHES),
      "10.0.0.2 [('10.0.0.2', 'v1')]",
    );
    assert.equal(
      python(fakes, script(''), LOCALSTACK_PATCHES),
      "10.0.0.2 [('10.0.0.2', 'v1')]",
    );
  });

  it('starts one environment of each on-demand LocalStack Lambda version before reporting it Active', () => {
    const printed = python(
      {
        'localstack/aws/api/lambda_.py': [
          'class State:',
          '    Active = "Active"',
          '    Failed = "Failed"',
        ].join('\n'),
        'localstack/services/lambda_/invocation/version_manager.py': [
          'class VersionState:',
          '    def __init__(self, state):',
          '        self.state = state',
          'class Environment:',
          '    def __init__(self, fails):',
          '        if fails:',
          '            raise RuntimeError("startup timed out")',
          '        self.id = "env-1"',
          '        self.status = "READY"',
          '    def reserve(self):',
          '        self.status = "INVOKING"',
          '    def release(self):',
          '        self.status = "READY"',
          'class Assignments:',
          '    def __init__(self):',
          '        self.environments = {}',
          '    def start_environment(self, manager_id, version):',
          '        environment = Environment(version.fails)',
          '        self.environments.setdefault(manager_id, {})',
          '        return environment',
          'class Config:',
          '    def __init__(self, provider):',
          '        self.capacity_provider_config = provider',
          'class Version:',
          '    def __init__(self, provider=None, fails=False):',
          '        self.config = Config(provider)',
          '        self.fails = fails',
          'class LambdaVersionManager:',
          '    def __init__(self, version, state="Active"):',
          '        self.id = "manager-1"',
          '        self.function_arn = "arn:aws:lambda:us-east-1:000000000000:function:tasks-api"',
          '        self.function_version = version',
          '        self.assignment_service = Assignments()',
          '        self.result = state',
          '    def start(self):',
          '        return VersionState(self.result)',
        ].join('\n'),
      },
      [
        'from lambda_warm_start import LambdaWarmStart',
        'LambdaWarmStart.install()',
        'from localstack.services.lambda_.invocation.version_manager import LambdaVersionManager, Version',
        'def run(manager):',
        '    state = manager.start()',
        '    print(state.state, {key: environment.status for key, environment in manager.assignment_service.environments.get("manager-1", {}).items()})',
        'run(LambdaVersionManager(Version()))',
        'run(LambdaVersionManager(Version(), "Failed"))',
        'run(LambdaVersionManager(Version(provider={"arn": "x"})))',
        'run(LambdaVersionManager(Version(fails=True)))',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "Active {'env-1': 'READY'}",
      'Failed {}',
      'Active {}',
      'Active {}',
    ]);
  });

  it('names each LocalStack queue by the URL AWS gives it, under the SQS endpoint of its region', () => {
    const printed = python(
      {
        'localstack/services/sqs/models.py': [
          'class SqsQueue:',
          '    def __init__(self, name, region, account_id):',
          '        self.name, self.region, self.account_id = name, region, account_id',
          '    def url(self, context):',
          '        return f"http://localstack:4566/{self.account_id}/{self.name}"',
          'class FifoQueue(SqsQueue):',
          '    pass',
        ].join('\n'),
      },
      [
        'from sqs_queue_urls import SqsQueueUrls',
        'SqsQueueUrls.install()',
        'from localstack.services.sqs.models import FifoQueue, SqsQueue',
        'print(SqsQueue("dev-inbox", "us-east-1", "000000000000").url(None))',
        'print(FifoQueue("dev-jobs.fifo", "eu-west-1", "000000000002").url(None))',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      'https://sqs.us-east-1.amazonaws.com/000000000000/dev-inbox',
      'https://sqs.eu-west-1.amazonaws.com/000000000002/dev-jobs.fifo',
    ]);
  });

  it('removes the redrive allow policy SetQueueAttributes clears on a LocalStack queue', () => {
    const printed = python(
      {
        'localstack/services/sqs/provider.py': [
          'class Queue:',
          '    def __init__(self):',
          '        self.attributes = {}',
          'class SqsProvider:',
          '    def __init__(self):',
          '        self.queue = Queue()',
          '    def _resolve_queue(self, context, queue_url):',
          '        return self.queue',
          '    def set_queue_attributes(self, context, queue_url, attributes, **kwargs):',
          '        self.queue.attributes.update(attributes)',
        ].join('\n'),
      },
      [
        'from sqs_redrive_allow_policy import SqsRedriveAllowPolicyClears',
        'SqsRedriveAllowPolicyClears.install()',
        'from localstack.services.sqs.provider import SqsProvider',
        'provider = SqsProvider()',
        'provider.set_queue_attributes(None, "url", {"RedriveAllowPolicy": "{\\"redrivePermission\\":\\"allowAll\\"}"})',
        'print(sorted(provider.queue.attributes))',
        'provider.set_queue_attributes(None, "url", {"RedriveAllowPolicy": "", "VisibilityTimeout": "30"})',
        'print(provider.queue.attributes)',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "['RedriveAllowPolicy']",
      "{'VisibilityTimeout': '30'}",
    ]);
  });

  it('puts an RDS primary, its proxy and its replica on the emulator PostgreSQL, with the master secret in LocalStack', () => {
    const printed = python(
      {
        'moto/rds/models.py': [
          'class MasterUserSecret:',
          '    pass',
          'class DBInstance:',
          '    def __init__(self, identifier, replica, managed, kms):',
          '        self.db_instance_identifier = identifier',
          '        self.is_replica = replica',
          '        self.master_username = "platform_admin"',
          '        self.account_id = "000000000002"',
          '        self.region = "us-east-1"',
          '        self.arn = "arn:aws:rds:us-east-1:000000000002:db:" + identifier',
          '        if managed:',
          '            self.master_user_secret = MasterUserSecret(self, kms)',
          '    @property',
          '    def address(self):',
          '        return self.db_instance_identifier + ".aaaaaaaaaa.us-east-1.rds.amazonaws.com"',
          'class DBProxy:',
          '    def __init__(self, name):',
          '        self.endpoint = name + ".db-proxy-x.us-east-1.rds.amazonaws.com"',
        ].join('\n'),
        'pg8000/native.py': [
          'def identifier(name):',
          "    return '\"' + name + '\"'",
          'def literal(value):',
          '    return "\'" + value + "\'"',
        ].join('\n'),
      },
      [
        'import json',
        'from rds import RdsOnEmulatorPostgres',
        'statements, clients = [], []',
        'class Connection:',
        '    def __init__(self, **kwargs):',
        '        statements.append(("connect", kwargs["user"], kwargs["host"], kwargs["ssl_context"]))',
        '    def run(self, sql, **params):',
        '        statements.append(sql.split(" PASSWORD ")[0])',
        '        return [] if sql.startswith("SELECT") else None',
        '    def close(self):',
        '        pass',
        'class Client:',
        '    def __init__(self, service, **kwargs):',
        '        clients.append((service, kwargs["aws_access_key_id"], kwargs["endpoint_url"]))',
        '        self.created = None',
        '    def create_secret(self, **arguments):',
        '        self.created = arguments',
        '        return {"ARN": "arn:aws:secretsmanager:us-east-1:000000000002:secret:" + arguments["Name"]}',
        '    def describe_key(self, KeyId):',
        '        return {"KeyMetadata": {"Arn": "arn:aws:kms:us-east-1:000000000002:key/" + KeyId.split("/")[-1]}}',
        'environ = {"EMULATOR_DB_HOST": "postgres", "EMULATOR_DB_REPLICA_HOST": "postgres-replica", "EMULATOR_DB_PASSWORD": "admin-password", "EMULATOR_AWS_ENDPOINT": "http://localstack:4566"}',
        'RdsOnEmulatorPostgres.install(environ, Connection, Client)',
        'from moto.rds import models',
        'primary = models.DBInstance("dev-postgres", False, True, "alias/dev-secrets")',
        'replica = models.DBInstance("dev-postgres-replica-1", True, False, None)',
        'print(primary.address, replica.address, models.DBProxy("dev-proxy").endpoint)',
        'print(statements)',
        'secret = primary.master_user_secret',
        'value = json.loads(secret.client.created["SecretString"])',
        'print(value["username"], len(value["password"]), secret.client.created["KmsKeyId"], secret.secret_arn.startswith("arn:aws:secretsmanager:us-east-1:000000000002:secret:rds!db-"))',
        'print(secret.kms_key_id, secret.secret_status, secret.secret_status)',
        'print(sorted(set(clients)))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'postgres postgres-replica postgres',
      `[('connect', 'platform', 'postgres', None), 'SELECT 1 FROM pg_roles WHERE rolname = :name', 'CREATE ROLE "platform_admin" WITH LOGIN CREATEDB CREATEROLE', 'GRANT "rds_iam" TO "platform_admin" WITH ADMIN OPTION', 'GRANT "rds_replication" TO "platform_admin" WITH ADMIN OPTION', 'GRANT CREATE ON DATABASE "postgres" TO "platform_admin"']`,
      'platform_admin 32 alias/dev-secrets True',
      'arn:aws:kms:us-east-1:000000000002:key/dev-secrets creating active',
      "[('kms', '000000000002', 'http://localstack:4566'), ('secretsmanager', '000000000002', 'http://localstack:4566')]",
    ]);
  });

  it('stores ElastiCache serverless caches at the emulator Valkey and user groups linked to their users', () => {
    const printed = python(
      {
        'moto/core/responses.py': [
          'class ActionResult:',
          '    def __init__(self, result):',
          '        self.result = result',
        ].join('\n'),
        'moto/elasticache/exceptions.py':
          'class ElastiCacheException(Exception):\n    pass',
        'moto/elasticache/models.py': [
          'class User:',
          '    def __init__(self, name, access_string, passwords=None):',
          '        self.name = name',
          '        self.access_string = access_string',
          '        self.passwords = passwords or []',
          '        self.user_group_ids = []',
          'class Tags:',
          '    def __init__(self):',
          '        self.tags = {}',
          '    def tag_resource(self, arn, tags):',
          '        self.tags[arn] = tags',
          'class ElastiCacheBackend:',
          '    def __init__(self):',
          '        self.arn_regex = None',
          '        self.users = {"default": User("default", "off ~* -@all"), "app": User("dev-app", "on ~app:* +@all"), "ops": User("dev-ops", "on ~* +@read", ["secret-password-1"])}',
          '        self.tagging_service = Tags()',
        ].join('\n'),
        'moto/elasticache/responses.py': [
          'class ElastiCacheResponse:',
          '    region = "us-east-1"',
          '    current_account = "000000000000"',
          '    def __init__(self, backend, params):',
          '        self.elasticache_backend = backend',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
        ].join('\n'),
      },
      [
        'import io',
        'from elasticache import ElastiCacheServerless, ValkeyAcl',
        'class Acl:',
        '    def apply(self, users, removed):',
        '        print("acl", users, removed)',
        'ElastiCacheServerless.install({"EMULATOR_CACHE_HOST": "valkey-cluster-1"}, Acl())',
        'from moto.elasticache.exceptions import ElastiCacheException',
        'from moto.elasticache.models import ElastiCacheBackend',
        'from moto.elasticache.responses import ElastiCacheResponse',
        'backend = ElastiCacheBackend()',
        'call = lambda op, params: getattr(ElastiCacheResponse(backend, params), op)().result',
        'print(bool(backend.arn_regex.match("arn:aws:elasticache:us-east-1:000000000000:serverlesscache:dev-valkey")))',
        'group = call("create_user_group", {"UserGroupId": "dev-valkey", "Engine": "valkey", "UserIds": ["default", "app", "ops"], "Tags": [{"Key": "Stack", "Value": "data"}]})',
        'print(group["ARN"], backend.users["app"].user_group_ids, list(backend.tagging_service.tags))',
        'cache = call("create_serverless_cache", {"ServerlessCacheName": "dev-valkey", "Engine": "valkey", "MajorEngineVersion": "8", "UserGroupId": "dev-valkey"})["ServerlessCache"]',
        'print(cache["Endpoint"], cache["Status"], cache["ARN"])',
        'call("modify_serverless_cache", {"ServerlessCacheName": "dev-valkey", "SnapshotRetentionLimit": 7})',
        'print(call("describe_serverless_caches", {"ServerlessCacheName": "dev-valkey"})["ServerlessCaches"][0]["SnapshotRetentionLimit"])',
        'print(call("modify_user_group", {"UserGroupId": "dev-valkey", "UserIdsToRemove": ["app"]})["UserIds"], backend.users["app"].user_group_ids)',
        'print(call("delete_serverless_cache", {"ServerlessCacheName": "dev-valkey"})["ServerlessCache"]["Status"])',
        'print(call("delete_user_group", {"UserGroupId": "dev-valkey"})["Status"], backend.users["default"].user_group_ids)',
        'for op, params in (("describe_serverless_caches", {"ServerlessCacheName": "dev-valkey"}), ("describe_user_groups", {"UserGroupId": "dev-valkey"})):',
        '    try:',
        '        call(op, params)',
        '    except ElastiCacheException as error:',
        '        print(type(error).__name__)',
        'print(ValkeyAcl.encode("ACL", "DELUSER", "dev-app"))',
        'print(ValkeyAcl.read(io.BytesIO(b"*2\\r\\n$2\\r\\nOK\\r\\n+PONG\\r\\n")))',
        'try:',
        '    ValkeyAcl.read(io.BytesIO(b"-ERR Error in ACL SETUSER modifier\\r\\n"))',
        'except RuntimeError as error:',
        '    print(error)',
        'acl = ValkeyAcl("valkey-cluster-1", 6379, "/ca.pem")',
        'acl.command = lambda host, *parts: print(host, *parts) if parts[0] == "ACL" else "a1 10.0.0.2:6379@16379,valkey-cluster-1 myself,master - 0 0 1 connected 0-5460\\nb2 10.0.0.3:6379@16379,valkey-cluster-2 master - 0 0 2 connected 5461-16383\\n"',
        'acl.apply({"dev-app": ["nopass", "on"]}, ["dev-old"])',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'True',
      'acl {} []',
      "arn:aws:elasticache:us-east-1:000000000000:usergroup:dev-valkey ['dev-valkey'] ['arn:aws:elasticache:us-east-1:000000000000:usergroup:dev-valkey']",
      "acl {'dev-app': ['nopass', 'on', '~app:*', '+@all'], 'dev-ops': ['>secret-password-1', 'on', '~*', '+@read']} []",
      "{'Address': 'valkey-cluster-1', 'Port': 6379} available arn:aws:elasticache:us-east-1:000000000000:serverlesscache:dev-valkey",
      "acl {'dev-app': ['nopass', 'on', '~app:*', '+@all'], 'dev-ops': ['>secret-password-1', 'on', '~*', '+@read']} []",
      '7',
      "acl {'dev-ops': ['>secret-password-1', 'on', '~*', '+@read']} ['dev-app']",
      "['default', 'ops'] []",
      "acl {} ['dev-ops']",
      'deleting',
      'acl {} []',
      'deleting []',
      'ServerlessCacheNotFoundFault',
      'UserGroupNotFound',
      "b'*3\\r\\n$3\\r\\nACL\\r\\n$7\\r\\nDELUSER\\r\\n$7\\r\\ndev-app\\r\\n'",
      "['OK', 'PONG']",
      'ERR Error in ACL SETUSER modifier',
      'valkey-cluster-1 ACL SETUSER dev-app reset nopass on',
      'valkey-cluster-1 ACL DELUSER dev-old',
      'valkey-cluster-2 ACL SETUSER dev-app reset nopass on',
      'valkey-cluster-2 ACL DELUSER dev-old',
    ]);
  });

  it('serves an application of the repository and creates its change set in the caller account of LocalStack', () => {
    const printed = python(
      {},
      [
        'import io, json, zipfile',
        'from server import ServerlessRepository',
        'calls = []',
        'class Client:',
        '    def __init__(self, service, **kwargs):',
        '        self.service = service',
        '        self.kwargs = kwargs',
        '    def get_caller_identity(self):',
        '        return {"Account": self.kwargs["aws_access_key_id"]}',
        '    def create_bucket(self, Bucket):',
        '        calls.append(("bucket", Bucket))',
        '    def put_object(self, Bucket, Key, Body):',
        '        names = sorted(zipfile.ZipFile(io.BytesIO(Body)).namelist())',
        '        calls.append(("object", Bucket, Key, [name for name in names if not name.startswith("pg8000/")][:3]))',
        '    def describe_stacks(self):',
        '        return {"Stacks": []}',
        '    def create_change_set(self, **arguments):',
        '        calls.append(("change set", arguments["StackName"], arguments["ChangeSetType"], arguments["Capabilities"], arguments["Parameters"], arguments["Tags"][-2:], "${CodeBucket}" in arguments["TemplateBody"]))',
        '        return {"Id": "arn:change-set", "StackId": "arn:stack"}',
        `repository = ServerlessRepository(${JSON.stringify(join(SERVERLESSREPO, 'applications'))}, [], "http://localstack:4566", Client)`,
        'app = "arn:aws:serverlessrepo:us-east-1:297356786788:applications/SecretsManagerRDSPostgreSQLRotationSingleUser"',
        'status, view = repository.handle("GET", "/applications/" + app.replace(":", "%3A").replace("/", "%2F"), b"", None)',
        'print(status, view["version"]["semanticVersion"], view["version"]["requiredCapabilities"])',
        'print(repository.handle("GET", "/applications/missing", b"", None)[0])',
        'body = json.dumps({"stackName": "dev-db-rotation", "capabilities": ["CAPABILITY_IAM"], "parameterOverrides": [{"name": "functionName", "value": "dev-db-rotation"}]}).encode()',
        'authorization = "AWS4-HMAC-SHA256 Credential=000000000002/20261207/us-east-1/serverlessrepo/aws4_request, SignedHeaders=host, Signature=x"',
        'status, created = repository.handle("POST", "/applications/" + app.replace("/", "%2F") + "/changesets", body, authorization)',
        'print(status, created)',
        'for call in calls:',
        '    print(call)',
      ],
      SERVERLESSREPO,
    ).split('\n');

    assert.deepEqual(printed, [
      "200 1.1.0 ['CAPABILITY_IAM', 'CAPABILITY_RESOURCE_POLICY']",
      '404',
      "201 {'applicationId': 'arn:aws:serverlessrepo:us-east-1:297356786788:applications/SecretsManagerRDSPostgreSQLRotationSingleUser', 'changeSetId': 'arn:change-set', 'semanticVersion': '1.1.0', 'stackId': 'arn:stack'}",
      "('bucket', 'nt-emulator-serverlessrepo-000000000002')",
      "('object', 'nt-emulator-serverlessrepo-000000000002', 'SecretsManagerRDSPostgreSQLRotationSingleUser/1.1.0.zip', ['lambda_function.py'])",
      "('change set', 'serverlessrepo-dev-db-rotation', 'CREATE', ['CAPABILITY_IAM'], [{'ParameterKey': 'functionName', 'ParameterValue': 'dev-db-rotation'}], [{'Key': 'serverlessrepo:applicationId', 'Value': 'arn:aws:serverlessrepo:us-east-1:297356786788:applications/SecretsManagerRDSPostgreSQLRotationSingleUser'}, {'Key': 'serverlessrepo:semanticVersion', 'Value': '1.1.0'}], False)",
    ]);
  });

  it('rotates a PostgreSQL user secret in the four steps of the single user strategy', () => {
    const printed = python(
      {
        'boto3/__init__.py':
          'def client(name):\n    raise AssertionError("not called")',
        'pg8000/native.py': [
          'def identifier(name):',
          "    return '\"' + name + '\"'",
          'def literal(value):',
          '    return "\'" + value.replace("\'", "\'\'") + "\'"',
          'class Connection:',
          '    pass',
        ].join('\n'),
      },
      [
        'import json',
        'from lambda_function import SingleUserRotation',
        'class NotFound(Exception):',
        '    pass',
        'class Exceptions:',
        '    ResourceNotFoundException = NotFound',
        'class Secrets:',
        '    exceptions = Exceptions',
        '    def __init__(self):',
        '        current = {"username": "tasks_app", "password": "old", "host": "postgres", "port": 5432, "dbname": "postgres"}',
        '        self.versions = {"v1": {"value": current, "stages": ["AWSCURRENT"]}}',
        '    def get_secret_value(self, SecretId, VersionStage, VersionId=None):',
        '        for version, stored in self.versions.items():',
        '            if VersionStage in stored["stages"] and VersionId in (None, version):',
        '                return {"SecretString": json.dumps(stored["value"])}',
        '        raise NotFound(VersionStage)',
        '    def get_random_password(self, ExcludeCharacters):',
        '        return {"RandomPassword": "new"}',
        '    def put_secret_value(self, SecretId, ClientRequestToken, SecretString, VersionStages):',
        '        self.versions[ClientRequestToken] = {"value": json.loads(SecretString), "stages": VersionStages}',
        '    def describe_secret(self, SecretId):',
        '        return {"VersionIdsToStages": {version: stored["stages"] for version, stored in self.versions.items()}}',
        '    def update_secret_version_stage(self, SecretId, VersionStage, MoveToVersionId, RemoveFromVersionId):',
        '        self.versions[RemoveFromVersionId]["stages"].remove(VersionStage)',
        '        self.versions[MoveToVersionId]["stages"] = [VersionStage]',
        'log = []',
        'class Connection:',
        '    def __init__(self, secret):',
        '        log.append(("login", secret["username"], secret["password"]))',
        '    def run(self, sql, **params):',
        '        log.append((sql, params.get("password")))',
        '    def close(self):',
        '        pass',
        'secrets = Secrets()',
        'rotation = SingleUserRotation(secrets, Connection)',
        'for step in ("createSecret", "createSecret", "setSecret", "testSecret", "finishSecret", "finishSecret"):',
        '    rotation.run({"Step": step, "SecretId": "arn:secret", "ClientRequestToken": "v2"})',
        'print(log)',
        'print({version: stored["stages"] for version, stored in secrets.versions.items()})',
        'print(json.loads(secrets.get_secret_value(SecretId="arn:secret", VersionStage="AWSCURRENT")["SecretString"])["password"])',
      ],
      join(
        SERVERLESSREPO,
        'applications/SecretsManagerRDSPostgreSQLRotationSingleUser/code',
      ),
    ).split('\n');

    assert.deepEqual(printed, [
      `[('login', 'tasks_app', 'old'), ('ALTER USER "tasks_app" WITH PASSWORD \\'new\\'', None), ('login', 'tasks_app', 'new'), ('SELECT 1', None)]`,
      "{'v1': [], 'v2': ['AWSCURRENT']}",
      'new',
    ]);
  });

  it('marks the parameters a user sets on an RDS group and keeps the Performance Insights of an instance', () => {
    const printed = python(
      {
        'moto/rds/models.py': [
          'from collections import defaultdict',
          'class DBParameterGroup:',
          '    def __init__(self):',
          '        self.parameters = defaultdict(dict)',
          '    def update_parameters(self, new_parameters):',
          '        for new in new_parameters:',
          '            self.parameters[new["ParameterName"]].update(new)',
          'class DBInstance:',
          '    pass',
          'class MasterUserSecret:',
          '    pass',
          'class DBProxy:',
          '    pass',
        ].join('\n'),
        'moto/rds/responses.py': [
          'from moto.rds.models import DBInstance',
          'class Result:',
          '    def __init__(self, result):',
          '        self.result = result',
          'class RDSResponse:',
          '    def __init__(self, params):',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def create_db_instance(self):',
          '        return Result({"DBInstance": DBInstance()})',
          '    def modify_db_instance(self):',
          '        return Result({"DBInstance": DBInstance()})',
        ].join('\n'),
      },
      [
        'from rds import RdsReadBack',
        'RdsReadBack.install()',
        'from moto.rds.models import DBParameterGroup',
        'from moto.rds.responses import RDSResponse',
        'group = DBParameterGroup()',
        'group.update_parameters(iter([{"ParameterName": "log_lock_waits", "ParameterValue": "1", "ApplyMethod": "immediate"}]))',
        'print(dict(group.parameters))',
        'for op in ("create_db_instance", "modify_db_instance"):',
        '    instance = getattr(RDSResponse({"EnablePerformanceInsights": "true", "PerformanceInsightsKMSKeyId": "arn:key", "PerformanceInsightsRetentionPeriod": "7"}), op)().result["DBInstance"]',
        '    print(instance.performance_insights_enabled, instance.performance_insights_kms_key_id, instance.performance_insights_retention_period)',
        'print(hasattr(RDSResponse({}).create_db_instance().result["DBInstance"], "performance_insights_enabled"))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "{'log_lock_waits': {'ParameterName': 'log_lock_waits', 'ParameterValue': '1', 'ApplyMethod': 'immediate', 'Source': 'user'}}",
      'True arn:key 7',
      'True arn:key 7',
      'False',
    ]);
  });

  it('keeps the VPC configuration of a LocalStack function with the VPC the emulator EC2 holds', () => {
    const printed = python(
      {
        'localstack/services/lambda_/provider.py': [
          'from dataclasses import dataclass',
          '@dataclass',
          'class VpcConfig:',
          '    vpc_id: str',
          '    security_group_ids: list',
          '    subnet_ids: list',
          'class LambdaProvider:',
          '    def _build_vpc_config(self, account_id, region_name, vpc_config=None):',
          '        return None',
        ].join('\n'),
      },
      [
        'from lambda_vpc_config import LambdaVpcConfigs',
        'calls = []',
        'class EC2:',
        '    def __init__(self, service, **kwargs):',
        '        calls.append((service, kwargs["endpoint_url"], kwargs["aws_access_key_id"]))',
        '    def describe_subnets(self, SubnetIds):',
        '        return {"Subnets": [{"VpcId": "vpc-" + SubnetIds[0][7:]}]}',
        'LambdaVpcConfigs.install({"EMULATOR_AWS_ENDPOINT": "http://aws:4566"}, EC2)',
        'from localstack.services.lambda_.provider import LambdaProvider',
        'provider = LambdaProvider()',
        'print(provider._build_vpc_config("000000000002", "us-east-1", {"SubnetIds": ["subnet-a1", "subnet-b2"], "SecurityGroupIds": ["sg-1"]}))',
        'print(provider._build_vpc_config("000000000002", "us-east-1", None), provider._build_vpc_config("000000000002", "us-east-1", {"SubnetIds": []}))',
        'print(calls)',
      ],
      LOCALSTACK_PATCHES,
    ).split('\n');

    assert.deepEqual(printed, [
      "VpcConfig(vpc_id='vpc-a1', security_group_ids=['sg-1'], subnet_ids=['subnet-a1', 'subnet-b2'])",
      'None None',
      "[('ec2', 'http://aws:4566', '000000000002')]",
    ]);
  });

  it('serves the CloudFront policies, with the managed ones of AWS, and adds their routes', () => {
    const printed = python(
      {
        'moto/core/exceptions.py':
          'class ServiceException(Exception):\n    pass',
        'moto/core/responses.py': [
          'class ActionResult:',
          '    def __init__(self, result):',
          '        self.result = result',
          'class EmptyResult:',
          '    result = None',
        ].join('\n'),
        'moto/cloudfront/urls.py': 'url_paths = {}',
        'moto/cloudfront/responses.py': [
          'class Backend:',
          '    pass',
          'BACKEND = Backend()',
          'class CloudFrontResponse:',
          '    dispatch = "dispatch"',
          '    def __init__(self, params):',
          '        self.backend = BACKEND',
          '        self.params = params',
          '    def _get_param(self, name, default=None):',
          '        return self.params.get(name, default)',
        ].join('\n'),
      },
      [
        'from cloudfront import CloudFrontPolicies',
        'CloudFrontPolicies.install()',
        'from moto.core.exceptions import ServiceException',
        'from moto.cloudfront import urls',
        'from moto.cloudfront.responses import CloudFrontResponse',
        'call = lambda op, params: getattr(CloudFrontResponse(params), op)().result',
        'managed = call("list_cache_policies", {"Type": "managed"})["CachePolicyList"]["Items"]',
        'print(sorted((item["Type"], item["CachePolicy"]["CachePolicyConfig"]["Name"]) for item in managed))',
        'print(call("get_origin_request_policy", {"Id": "b689b0a8-53d0-40ab-baf2-68738e2966ac"})["OriginRequestPolicy"]["OriginRequestPolicyConfig"]["Name"])',
        'created = call("create_response_headers_policy", {"ResponseHeadersPolicyConfig": {"Name": "security"}})',
        'policy_id = created["ResponseHeadersPolicy"]["Id"]',
        'print(created["Location"].endswith("/response-headers-policy/" + policy_id), bool(created["ETag"]))',
        'updated = call("update_response_headers_policy", {"Id": policy_id, "ResponseHeadersPolicyConfig": {"Name": "security", "Comment": "v2"}})',
        'print(updated["ETag"] != created["ETag"], call("get_response_headers_policy_config", {"Id": policy_id})["ResponseHeadersPolicyConfig"])',
        'print([item["Type"] for item in call("list_response_headers_policies", {})["ResponseHeadersPolicyList"]["Items"]])',
        'call("delete_response_headers_policy", {"Id": policy_id})',
        'try:',
        '    call("get_response_headers_policy", {"Id": policy_id})',
        'except ServiceException:',
        '    print("gone")',
        'print(len(urls.url_paths), sorted(urls.url_paths)[0])',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "[('managed', 'Managed-CachingDisabled'), ('managed', 'Managed-CachingOptimized')]",
      'Managed-AllViewerExceptHostHeader',
      'True True',
      "True {'Name': 'security', 'Comment': 'v2'}",
      "['custom']",
      'gone',
      '9 {0}/2020-05-31/cache-policy$',
    ]);
  });

  it('reads a CloudFront distribution back without forwarded values, default certificate or lost access control', () => {
    const printed = python(
      {
        'moto/cloudfront/models.py': [
          'class DefaultCacheBehaviour:',
          '    def __init__(self, config):',
          '        self.forwarded_values = {"QueryString": False}',
          'class ViewerCertificate:',
          '    def __init__(self, config):',
          '        self.cloud_front_default_certificate = config.get("CloudFrontDefaultCertificate", True)',
          '        self.certificate_source = "cloudfront"',
          'class Origin:',
          '    def __init__(self, origin):',
          '        self.id = origin["Id"]',
        ].join('\n'),
      },
      [
        'from cloudfront import CloudFrontDistributionReadBack',
        'CloudFrontDistributionReadBack.install()',
        'from moto.cloudfront import models',
        'print(models.DefaultCacheBehaviour({"CachePolicyId": "abc"}).forwarded_values, models.DefaultCacheBehaviour({}).forwarded_values)',
        'acm = models.ViewerCertificate({"ACMCertificateArn": "arn:cert"})',
        'print(acm.cloud_front_default_certificate, acm.certificate_source, models.ViewerCertificate({}).cloud_front_default_certificate)',
        'print(repr(models.Origin({"Id": "web-s3", "OriginAccessControlId": "OAC1"}).origin_access_control_id), repr(models.Origin({"Id": "api"}).origin_access_control_id))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      "None {'QueryString': False}",
      'False acm True',
      "'OAC1' ''",
    ]);
  });

  it('keeps the tags of an Application Auto Scaling target and lists, adds and removes them', () => {
    const printed = python(
      {
        'moto/applicationautoscaling/responses.py': [
          'import json',
          'class Backend:',
          '    pass',
          'BACKEND = Backend()',
          'class ApplicationAutoScalingResponse:',
          '    def __init__(self, params):',
          '        self.applicationautoscaling_backend = BACKEND',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def register_scalable_target(self):',
          '        return json.dumps({"ScalableTargetARN": "arn:target"})',
        ].join('\n'),
      },
      [
        'from applicationautoscaling import ApplicationAutoScalingTags',
        'ApplicationAutoScalingTags.install()',
        'from moto.applicationautoscaling.responses import ApplicationAutoScalingResponse',
        'call = lambda op, params: getattr(ApplicationAutoScalingResponse(params), op)()',
        'print(call("register_scalable_target", {"Tags": {"Stack": "service"}}))',
        'call("tag_resource", {"ResourceARN": "arn:target", "Tags": {"Name": "tasks"}})',
        'call("untag_resource", {"ResourceARN": "arn:target", "TagKeys": ["Stack"]})',
        'print(call("list_tags_for_resource", {"ResourceARN": "arn:target"}), call("list_tags_for_resource", {"ResourceARN": "arn:other"}))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{"ScalableTargetARN": "arn:target"}',
      '{"Tags": {"Name": "tasks"}} {"Tags": {}}',
    ]);
  });

  it('brings an ECS service to its desired count and answers its deployments as SUCCESSFUL', () => {
    const printed = python(
      {
        'moto/core/responses.py': [
          'class ActionResult:',
          '    def __init__(self, result):',
          '        self.result = result',
        ].join('\n'),
        'moto/ecs/responses.py': [
          'class Service:',
          '    def __init__(self, name, desired):',
          '        self.name = name',
          '        self.arn = "arn:aws:ecs:us-east-1:000000000000:service/dev/" + name',
          '        self.cluster_arn = "arn:aws:ecs:us-east-1:000000000000:cluster/dev"',
          '        self.cluster_name = "dev"',
          '        self.desired_count = desired',
          '        self.running_count = 0',
          '        self.pending_count = desired',
          '        self.deployments = [{"id": "ecs-svc/42", "createdAt": "t0", "updatedAt": "t1", "rolloutState": "IN_PROGRESS", "runningCount": 0}]',
          'class Backend:',
          '    def __init__(self):',
          '        self.services = {}',
          'BACKEND = Backend()',
          'class EC2ContainerServiceResponse:',
          '    def __init__(self, params):',
          '        self.ecs_backend = BACKEND',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def create_service(self):',
          '        BACKEND.services["dev:" + self.params["serviceName"]] = Service(self.params["serviceName"], self.params["desiredCount"])',
          '        return "created"',
          '    def update_service(self):',
          '        return "updated"',
          '    def describe_services(self):',
          '        return "described"',
        ].join('\n'),
      },
      [
        'from ecs_services import EcsServiceDeployments',
        'EcsServiceDeployments.install()',
        'from moto.ecs.responses import BACKEND, EC2ContainerServiceResponse',
        'call = lambda op, params: getattr(EC2ContainerServiceResponse(params), op)()',
        'call("create_service", {"serviceName": "api", "desiredCount": 2})',
        'service = BACKEND.services["dev:api"]',
        'print(service.running_count, service.pending_count, service.deployments[0]["rolloutState"], service.deployments[0]["runningCount"])',
        'listed = call("list_service_deployments", {"cluster": "dev", "service": "api"}).result["serviceDeployments"]',
        'print(listed[0]["status"], listed[0]["serviceDeploymentArn"])',
        'described = call("describe_service_deployments", {"serviceDeploymentArns": [listed[0]["serviceDeploymentArn"]]}).result',
        'print(described["serviceDeployments"][0]["targetServiceRevision"]["runningTaskCount"], described["failures"])',
        'print(call("list_service_deployments", {"cluster": "dev", "service": "other"}).result)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '2 0 COMPLETED 2',
      'SUCCESSFUL arn:aws:ecs:us-east-1:000000000000:service-deployment/dev/api/42',
      '2 []',
      "{'serviceDeployments': []}",
    ]);
  });

  it('answers the subscribers of a budget notification and the tags of a budget', () => {
    const printed = python(
      {
        'moto/budgets/exceptions.py':
          'class NotFoundException(Exception):\n    pass',
        'moto/budgets/responses.py': [
          'import json',
          'class Notification:',
          '    def __init__(self, details, subscribers):',
          '        self.details = details',
          '        self.subscribers = subscribers',
          'class Budget:',
          '    def __init__(self):',
          '        self.notifications = [Notification({"NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 80.0, "ThresholdType": "PERCENTAGE"}, [{"SubscriptionType": "EMAIL", "Address": "ops@example.com"}])]',
          'class Backend:',
          '    def __init__(self):',
          '        self.budgets = {"000000000000": {"dev-monthly": Budget()}}',
          'BACKEND = Backend()',
          'class BudgetsResponse:',
          '    def __init__(self, params):',
          '        self.backend = BACKEND',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def create_budget(self):',
          '        return json.dumps({})',
        ].join('\n'),
      },
      [
        'import json',
        'from budgets import BudgetSubscribers, BudgetTags',
        'BudgetSubscribers.install()',
        'BudgetTags.install()',
        'from moto.budgets.exceptions import NotFoundException',
        'from moto.budgets.responses import BudgetsResponse',
        'call = lambda op, params: getattr(BudgetsResponse(params), op)()',
        'where = {"AccountId": "000000000000", "BudgetName": "dev-monthly", "Notification": {"NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 80, "ThresholdType": "PERCENTAGE"}}',
        'call("create_subscriber", {**where, "Subscriber": {"SubscriptionType": "SNS", "Address": "arn:topic"}})',
        'call("update_subscriber", {**where, "OldSubscriber": {"SubscriptionType": "EMAIL", "Address": "ops@example.com"}, "NewSubscriber": {"SubscriptionType": "EMAIL", "Address": "dev@example.com"}})',
        'call("delete_subscriber", {**where, "Subscriber": {"SubscriptionType": "SNS", "Address": "arn:topic"}})',
        'print(call("describe_subscribers_for_notification", where))',
        'try:',
        '    call("describe_subscribers_for_notification", {**where, "Notification": {**where["Notification"], "Threshold": 90}})',
        'except NotFoundException:',
        '    print("no notification")',
        'call("create_budget", {"AccountId": "000000000000", "Budget": {"BudgetName": "dev-monthly"}, "ResourceTags": [{"Key": "Stack", "Value": "platform"}]})',
        'arn = "arn:aws:budgets::000000000000:budget/dev-monthly"',
        'call("tag_resource", {"ResourceARN": arn, "ResourceTags": [{"Key": "Name", "Value": "dev"}, {"Key": "Stack", "Value": "global"}]})',
        'call("untag_resource", {"ResourceARN": arn, "ResourceTagKeys": ["Name"]})',
        'print(call("list_tags_for_resource", {"ResourceARN": arn}))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '{"Subscribers": [{"SubscriptionType": "EMAIL", "Address": "dev@example.com"}]}',
      'no notification',
      '{"ResourceTags": [{"Key": "Stack", "Value": "global"}]}',
    ]);
  });

  it('answers ECR at the emulator registry: its address, the images it holds and their deletes', () => {
    const printed = python(
      {
        'moto/ecr/exceptions.py':
          'class ImageAlreadyExistsException(Exception):\n    pass',
        'moto/ecr/models.py': [
          'class Image:',
          '    def __init__(self, tag, manifest, digest):',
          '        self.image_tags = [tag]',
          '        self.manifest = manifest',
          '        self.digest = digest',
          '    def get_image_digest(self):',
          '        return self.digest',
          'class Repository:',
          '    def __init__(self, name):',
          '        self.name = name',
          '        self.uri = "000000000000.dkr.ecr.us-east-1.amazonaws.com/" + name',
          '        self.images = []',
        ].join('\n'),
        'moto/ecr/responses.py': [
          'from moto.ecr.models import Image, Repository',
          'class Result:',
          '    def __init__(self, result):',
          '        self.result = result',
          'class Backend:',
          '    def __init__(self):',
          '        self.repositories = {"dev/tasks": Repository("dev/tasks")}',
          '    def put_image(self, name, manifest, tag, media_type, digest):',
          '        self.repositories[name].images.append(Image(tag, manifest, digest))',
          'BACKEND = Backend()',
          'class ECRResponse:',
          '    def __init__(self, params):',
          '        self.ecr_backend = BACKEND',
          '        self.params = params',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
          '    def list_images(self):',
          '        return [tag for image in BACKEND.repositories["dev/tasks"].images for tag in image.image_tags]',
          '    def describe_images(self):',
          '        return "described"',
          '    def batch_get_image(self):',
          '        return "got"',
          '    def get_authorization_token(self):',
          '        return Result({"authorizationData": [{"proxyEndpoint": "https://000000000000.dkr.ecr.us-east-1.amazonaws.com"}]})',
          '    def batch_delete_image(self):',
          '        BACKEND.repositories["dev/tasks"].images = []',
          '        return "deleted"',
          '    def delete_repository(self):',
          '        return "gone"',
        ].join('\n'),
      },
      [
        'import hashlib, io, json',
        'from ecr import EcrOnEmulatorRegistry',
        'manifest = json.dumps({"mediaType": "application/vnd.oci.image.manifest.v1+json", "layers": []}).encode()',
        'digest = "sha256:" + hashlib.sha256(manifest).hexdigest()',
        'calls = []',
        'class Answer(io.BytesIO):',
        '    def __init__(self, body):',
        '        super().__init__(body)',
        '        self.headers = {"Content-Type": "application/vnd.oci.image.manifest.v1+json"}',
        '    def __enter__(self):',
        '        return self',
        '    def __exit__(self, *args):',
        '        pass',
        'def opener(request):',
        '    calls.append((request.get_method(), request.full_url))',
        '    if request.full_url.endswith("/tags/list"):',
        '        return Answer(json.dumps({"tags": ["sha-1"]}).encode())',
        '    return Answer(manifest)',
        'EcrOnEmulatorRegistry.install({"EMULATOR_ECR_HOST": "localhost:15000", "EMULATOR_ECR_URL": "http://ecr:5000"}, opener)',
        'from moto.ecr.models import Repository',
        'from moto.ecr.responses import BACKEND, ECRResponse',
        'print(Repository("dev/web").uri)',
        'print(ECRResponse({}).get_authorization_token().result)',
        'print(ECRResponse({"repositoryName": "dev/tasks"}).list_images(), BACKEND.repositories["dev/tasks"].images[0].get_image_digest() == digest)',
        'ECRResponse({"repositoryName": "dev/tasks"}).describe_images()',
        'print(len(BACKEND.repositories["dev/tasks"].images))',
        'calls.clear()',
        'ECRResponse({"repositoryName": "dev/tasks"}).batch_delete_image()',
        'print([call for call in calls if call[0] == "DELETE"] == [("DELETE", "http://ecr:5000/v2/dev/tasks/manifests/" + digest)])',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'localhost:15000/dev/web',
      "{'authorizationData': [{'proxyEndpoint': 'http://localhost:15000'}]}",
      "['sha-1'] True",
      '1',
      'True',
    ]);
  });

  it('reads back, deletes and registers targets in VPC Lattice as the API does', () => {
    const printed = python(
      {
        'moto/vpclattice/exceptions.py': [
          'class ResourceNotFoundException(Exception):',
          '    pass',
        ].join('\n'),
        'moto/vpclattice/responses.py': [
          'class Resource:',
          '    def __init__(self, id, **fields):',
          '        self.id = id',
          '        self.arn = "arn:aws:vpc-lattice:us-east-1:000000000000:x/" + id',
          '        self.name = id',
          '        self.__dict__.update(fields)',
          '    def to_dict(self):',
          '        return dict(vars(self))',
          'class Backend:',
          '    def __init__(self):',
          '        self.service_network_vpc_associations = {"snva-1": Resource("snva-1")}',
          '        self.service_network_service_associations = {"snsa-1": Resource("snsa-1")}',
          '        self.services = {"svc-1": Resource("svc-1")}',
          '        self.service_networks = {"sn-1": Resource("sn-1")}',
          '        self.listeners = {"listener-1": Resource("listener-1")}',
          '        self.rules = {"rule-1": Resource("rule-1", priority=10)}',
          '        self.target_groups = {"tg-1": Resource("tg-1")}',
          'class VPCLatticeResponse:',
          '    def __init__(self, backend, method, path, params=None):',
          '        self.backend = backend',
          '        self.path = path',
          '        self.params = params or {}',
          '    def _get_param(self, name):',
          '        return self.params.get(name)',
        ].join('\n'),
      },
      [
        'import json',
        'from vpc_lattice import VpcLatticeOperations',
        'VpcLatticeOperations.install()',
        'from moto.vpclattice.exceptions import ResourceNotFoundException',
        'from moto.vpclattice.responses import Backend, VPCLatticeResponse',
        'backend = Backend()',
        'call = lambda op, path, params=None: getattr(VPCLatticeResponse(backend, "", path, params), op)()',
        'print(json.loads(call("get_service_network_vpc_association", "/servicenetworkvpcassociations/snva-1"))["id"])',
        'print(json.loads(call("delete_service_network_vpc_association", "/servicenetworkvpcassociations/snva-1"))["status"])',
        'try:',
        '    call("get_service_network_vpc_association", "/servicenetworkvpcassociations/snva-1")',
        'except ResourceNotFoundException:',
        '    print("gone")',
        'rule = "/services/svc-1/listeners/listener-1/rules/rule-1"',
        'print(json.loads(call("update_rule", rule, {"priority": 20}))["priority"])',
        'print(json.loads(call("get_rule", rule))["isDefault"])',
        'targets = [{"id": "arn:aws:lambda:us-east-1:000000000000:function:api"}]',
        'call("register_targets", "/targetgroups/tg-1/registertargets", {"targets": targets})',
        'print(json.loads(call("list_targets", "/targetgroups/tg-1/listtargets"))["items"][0]["status"])',
        'call("deregister_targets", "/targetgroups/tg-1/deregistertargets", {"targets": targets})',
        'print(len(json.loads(call("list_targets", "/targetgroups/tg-1/listtargets"))["items"]))',
        'for op, path in (("delete_rule", rule), ("delete_listener", "/services/svc-1/listeners/listener-1"),',
        '                 ("delete_target_group", "/targetgroups/tg-1"), ("delete_service", "/services/svc-1"),',
        '                 ("delete_service_network_service_association", "/servicenetworkserviceassociations/snsa-1"),',
        '                 ("delete_service_network", "/servicenetworks/sn-1")):',
        '    call(op, path)',
        'print(sum(len(group) for group in vars(backend).values()))',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'snva-1',
      'DELETE_IN_PROGRESS',
      'gone',
      '20',
      'False',
      'HEALTHY',
      '0',
      '0',
    ]);
  });
  it('runs the containers an ECS service asks for from its task definition, and replaces or removes them as it changes', () => {
    const printed = python(FAKE_ECS, [
      'from ecs_agent import EcsAgent',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service',
      'api = {"name": "api", "image": "localhost:15000/dev/api@sha256:1", "essential": True, "command": ["node", "main.js"], "environment": [{"name": "NODE_EXTRA_CA_CERTS", "value": "/var/task/ca.pem"}], "secrets": [{"name": "TOKEN", "valueFrom": "arn:aws:secretsmanager:us-east-1:000000000000:secret:token"}]}',
      'backend = Backend([Definition("td:1", [{"name": "sidecar", "image": "side", "essential": False}, api]), Definition("td:2", [dict(api, image="localhost:15000/dev/api@sha256:2")])])',
      'engine = Engine()',
      'settings = {"aws_endpoint": "http://aws:4566", "network": "nt-emulator", "ca": "/host/ca.pem", "limit_memory": True}',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), settings)',
      'backend.services["dev:api"] = Service("api", "td:1", 2)',
      'agent.reconcile()',
      'print(engine.names(), backend.services["dev:api"]._emulator_running)',
      'spec = engine.containers_by_id["c1"]["Spec"]',
      'print(spec["Image"], spec["Cmd"], spec["HostConfig"])',
      'print(sorted(spec["Env"]))',
      'agent.reconcile()',
      'print(engine.pulled)',
      'backend.services["dev:api"].task_definition = "td:2"',
      'backend.services["dev:api"].desired_count = 1',
      'agent.reconcile()',
      'print(engine.names(), [item["Spec"]["Image"] for item in engine.containers_by_id.values()], backend.services["dev:api"]._emulator_running)',
      'backend.services["dev:api"].status = "INACTIVE"',
      'agent.reconcile()',
      'print(engine.names())',
    ]).split('\n');

    assert.deepEqual(printed, [
      "['nt-emulator-ecs-dev-api-0', 'nt-emulator-ecs-dev-api-1'] 2",
      "localhost:15000/dev/api@sha256:1 ['node', 'main.js'] {'NetworkMode': 'nt-emulator', 'Binds': ['/host/ca.pem:/var/task/ca.pem:ro'], 'Memory': 536870912}",
      "['AWS_ACCESS_KEY_ID=000000000000', 'AWS_DEFAULT_REGION=us-east-1', 'AWS_ENDPOINT_URL=http://aws:4566', 'AWS_REGION=us-east-1', 'AWS_SECRET_ACCESS_KEY=test', 'NODE_EXTRA_CA_CERTS=/var/task/ca.pem', 'TOKEN=secret of token']",
      "['localhost:15000/dev/api@sha256:1', 'localhost:15000/dev/api@sha256:1']",
      "['nt-emulator-ecs-dev-api-0'] ['localhost:15000/dev/api@sha256:2'] 1",
      '[]',
    ]);
  });

  it('runs a task of RunTask once and stops it with the exit code of its container, or the reason it could not start', () => {
    const printed = python(FAKE_ECS, [
      'from ecs_agent import EcsAgent',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service, Task',
      'backend = Backend([Definition("job:1", [{"name": "job", "image": "localhost:15000/dev/job@sha256:1"}]), Definition("job:2", [{"name": "job", "image": "missing"}])])',
      'engine = Engine(unpullable=("missing",))',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), {"aws_endpoint": "http://aws:4566", "network": "nt-emulator"})',
      'backend.tasks["dev"]["t1"] = Task("t1", "job:1")',
      'backend.tasks["dev"]["t2"] = Task("t2", "job:2")',
      'backend.tasks["dev"]["s1"] = Task("s1", "job:1", started_by="ecs-svc/1")',
      'agent.reconcile()',
      'print(engine.names(), "Memory" in engine.containers_by_id["c1"]["Spec"]["HostConfig"])',
      't2 = backend.tasks["dev"]["t2"]',
      'print(t2.last_status, t2.stopped_reason, t2.containers[0].exitCode)',
      'agent.reconcile()',
      'print(backend.tasks["dev"]["t1"].last_status)',
      'engine.exit("nt-emulator-ecs-task-t1", 3)',
      'agent.reconcile()',
      't1 = backend.tasks["dev"]["t1"]',
      'print(t1.last_status, t1.desired_status, t1.stopped_reason, t1.containers[0].exitCode, t1.containers[0].last_status)',
      'agent.reconcile()',
      'print(engine.names(), len(engine.pulled))',
    ]).split('\n');

    assert.deepEqual(printed, [
      'ecs agent: task arn:aws:ecs:us-east-1:000000000000:task/dev/t2: the engine did not pull missing',
      "['nt-emulator-ecs-task-t1'] False",
      'STOPPED CannotStartContainerError: the engine did not pull missing None',
      'RUNNING',
      'STOPPED STOPPED Essential container in task exited 3 STOPPED',
      '[] 1',
    ]);
  });

  it('pulls a task image over plain HTTP, through libpod on Podman, and fails on an error the engine streams', () => {
    const printed = python({}, [
      'from ecs_agent import Engine',
      'class Recorded(Engine):',
      '    def __init__(self, podman, answer):',
      '        super().__init__("/socket")',
      '        self.podman_answer, self.answer, self.calls = podman, answer, []',
      '    def call(self, method, path, body=None, version=Engine.VERSION):',
      '        self.calls.append(version + path)',
      '        return (self.podman_answer, None) if path == "/libpod/_ping" else (200, self.answer)',
      'for podman in (200, 404):',
      '    engine = Recorded(podman, \'{"status": "Pulling"}\\n{"id": "sha256:1"}\')',
      '    engine.pull("localhost:15000/dev/api@sha256:1")',
      '    engine.pull("localhost:15000/dev/api@sha256:1")',
      '    print(engine.calls)',
      'try:',
      '    Recorded(404, \'{"status": "Pulling"}\\n{"errorDetail": {}, "error": "manifest unknown"}\').pull("image")',
      'except RuntimeError as error:',
      '    print("refused", "manifest unknown" in str(error))',
      'try:',
      '    Recorded(200, {"error": "denied"}).pull("image")',
      'except RuntimeError as error:',
      '    print("refused", "denied" in str(error))',
    ]).split('\n');

    assert.deepEqual(printed, [
      "['/v4.0.0/libpod/_ping', '/v4.0.0/libpod/images/pull?reference=localhost%3A15000%2Fdev%2Fapi%40sha256%3A1&tlsVerify=false&policy=missing', '/v4.0.0/libpod/images/pull?reference=localhost%3A15000%2Fdev%2Fapi%40sha256%3A1&tlsVerify=false&policy=missing']",
      "['/v4.0.0/libpod/_ping', '/v1.41/images/create?fromImage=localhost%3A15000%2Fdev%2Fapi%40sha256%3A1', '/v1.41/images/create?fromImage=localhost%3A15000%2Fdev%2Fapi%40sha256%3A1']",
      'refused True',
      'refused True',
    ]);
  });

  it('reads the secrets of a task from Secrets Manager, with a JSON key, or Parameter Store of its account', () => {
    const printed = python({}, [
      'from ecs_agent import TaskSecrets',
      'class Client:',
      '    def __init__(self, service, **settings):',
      '        self.service, self.settings = service, settings',
      '    def get_secret_value(self, **arguments):',
      '        print(self.service, self.settings["aws_access_key_id"], self.settings["region_name"], self.settings["endpoint_url"], sorted(arguments.items()))',
      '        return {"SecretString": \'{"password": "p", "username": "u"}\'}',
      '    def get_parameter(self, Name, WithDecryption):',
      '        print(self.service, self.settings["aws_access_key_id"], Name, WithDecryption)',
      '        return {"Parameter": {"Value": "v"}}',
      'secrets = TaskSecrets("http://aws:4566", Client)',
      'print(secrets.value("arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf"))',
      'print(secrets.value("arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf:password::"))',
      'print(secrets.value("arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf:username:AWSPREVIOUS:"))',
      'print(secrets.value("arn:aws:ssm:eu-west-1:111111111111:parameter/app/flag"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      "secretsmanager 111111111111 eu-west-1 http://aws:4566 [('SecretId', 'arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf')]",
      '{"password": "p", "username": "u"}',
      "secretsmanager 111111111111 eu-west-1 http://aws:4566 [('SecretId', 'arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf')]",
      'p',
      "secretsmanager 111111111111 eu-west-1 http://aws:4566 [('SecretId', 'arn:aws:secretsmanager:eu-west-1:111111111111:secret:db-AbCdEf'), ('VersionStage', 'AWSPREVIOUS')]",
      'u',
      'ssm 111111111111 /app/flag True',
      'v',
    ]);
  });

  it('counts the CPU and memory a container leaves to its Fargate task as zero when Moto places the task', () => {
    const printed = python(
      { 'moto/ecs/models.py': 'class EC2ContainerServiceBackend:\n    pass' },
      [
        'from ecs_task_resources import EcsTaskResources',
        'EcsTaskResources.install()',
        'from moto.ecs.models import EC2ContainerServiceBackend',
        'class Definition:',
        '    container_definitions = [{"name": "app", "portMappings": [{"containerPort": 3000}]}, {"name": "side", "cpu": 128, "memoryReservation": 64, "portMappings": [{"containerPort": 80, "hostPort": 8080}]}]',
        'print(EC2ContainerServiceBackend._calculate_task_resource_requirements(Definition()))',
      ],
    );

    assert.equal(
      printed,
      "{'CPU': 128, 'MEMORY': 64, 'PORTS': [8080], 'PORTS_UDP': []}",
    );
  });
  it('starts the ECS agent only in the Moto server where the engine socket is mounted, and leaves the status of tasks to it', () => {
    const printed = python(
      {
        'boto3.py': 'client = "boto3 client"',
        'moto/ecs/models.py': 'ecs_backends = {}',
        'moto/elbv2/models.py': 'elbv2_backends = {}',
        'moto/vpclattice/models.py': 'vpclattice_backends = {}',
        'moto/moto_api/__init__.py': [
          'class StateManager:',
          '    transitions = {}',
          '    def set_transition(self, model_name, transition):',
          '        self.transitions[model_name] = transition',
          'state_manager = StateManager()',
        ].join('\n'),
      },
      [
        'import os, sys, tempfile, ecs_agent',
        'from moto.moto_api import state_manager',
        'started = []',
        'class Thread:',
        '    def __init__(self, target, name, daemon):',
        '        self.target, self.name, self.daemon = target, name, daemon',
        '    def start(self):',
        '        started.append(self)',
        'ecs_agent.threading.Thread = Thread',
        'ecs_agent.EcsAgent.install({"EMULATOR_ENGINE_SOCKET_PATH": "/nowhere/docker.sock"})',
        'print(started, state_manager.transitions)',
        'socket = tempfile.NamedTemporaryFile()',
        'ecs_agent.EcsAgent.install({"EMULATOR_ENGINE_SOCKET_PATH": socket.name})',
        'print(started, state_manager.transitions)',
        'import data_planes',
        'data_planes.os.getpid = lambda: 1',
        'ecs_agent.EcsAgent.install({"EMULATOR_ENGINE_SOCKET_PATH": socket.name, "EMULATOR_CA_HOST_PATH": "/host/ca.pem", "EMULATOR_LIMIT_MEMORY": "0"})',
        'agent = started[0].target.__self__',
        'print(started[0].name, started[0].daemon, agent.engine.path == socket.name, agent.secrets.endpoint, agent.settings)',
        'print(state_manager.transitions["ecs::task"]["progression"], state_manager.transitions["ecs::task"]["times"] == sys.maxsize)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '[] {}',
      '[] {}',
      "ecs-agent True True http://aws:4566 {'aws_endpoint': 'http://aws:4566', 'network': 'nt-emulator', 'ca': '/host/ca.pem', 'trust': '', 'limit_memory': False, 'dns': None}",
      'manual True',
    ]);
  });

  it('names the private DNS of every network interface from its address, whatever the DNS hostnames of its VPC', () => {
    const printed = python(
      {
        'moto/ec2/utils.py': [
          'def generate_dns_from_ip(ip):',
          '    return "ip-" + ip.replace(".", "-") + ".ec2.internal"',
        ].join('\n'),
        'moto/ec2/models/elastic_network_interfaces.py': [
          'class NetworkInterface:',
          '    def __init__(self, address, hostnames):',
          '        self.private_ip_address = address',
          '        if hostnames:',
          '            self.private_dns_name = "named by moto"',
        ].join('\n'),
      },
      [
        'from ec2_network_interfaces import NetworkInterfacePrivateDnsNames',
        'NetworkInterfacePrivateDnsNames.install()',
        'from moto.ec2.models.elastic_network_interfaces import NetworkInterface',
        'print(NetworkInterface("10.9.1.7", False).private_dns_name)',
        'print(NetworkInterface("10.9.1.8", True).private_dns_name)',
      ],
    ).split('\n');

    assert.deepEqual(printed, ['ip-10-9-1-7.ec2.internal', 'named by moto']);
  });
  it('registers each service container in the target groups of its service and deregisters it when it goes', () => {
    const printed = python(FAKE_ECS, [
      'from ecs_agent import EcsAgent, LoadBalancerTargets',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service',
      'class Balancers:',
      '    def __init__(self):',
      '        self.groups = {"tg/api": {}, "tg/admin": {}}',
      '    def register_targets(self, arn, targets):',
      '        for item in targets:',
      '            self.groups[arn][item["Id"]] = item["Port"]',
      '    def deregister_targets(self, arn, targets):',
      '        for item in targets:',
      '            del self.groups[arn][item["Id"]]',
      'balancers = Balancers()',
      'backend = Backend([Definition("td:1", [{"name": "api", "image": "api"}])])',
      'engine = Engine()',
      'settings = {"aws_endpoint": "http://aws:4566", "network": "nt-emulator", "dns": "10.0.0.250"}',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), settings, LoadBalancerTargets({"000000000000": {"us-east-1": balancers}}))',
      'service = Service("api", "td:1", 2)',
      'service.load_balancers = [{"targetGroupArn": "tg/api", "containerName": "api", "containerPort": 3000}]',
      'backend.services["dev:api"] = service',
      'agent.reconcile()',
      'print(balancers.groups, engine.containers_by_id["c1"]["Spec"]["HostConfig"]["Dns"])',
      'service.load_balancers.append({"targetGroupArn": "tg/admin", "containerName": "api", "containerPort": 3001})',
      'agent.reconcile()',
      'print(balancers.groups)',
      'service.desired_count = 1',
      'agent.reconcile()',
      'print(balancers.groups)',
      'service.status = "INACTIVE"',
      'agent.reconcile()',
      'print(balancers.groups, engine.names())',
    ]).split('\n');

    assert.deepEqual(printed, [
      "{'tg/api': {'10.0.0.1': 3000, '10.0.0.2': 3000}, 'tg/admin': {}} ['10.0.0.250']",
      "{'tg/api': {'10.0.0.1': 3000, '10.0.0.2': 3000}, 'tg/admin': {'10.0.0.1': 3001, '10.0.0.2': 3001}}",
      "{'tg/api': {'10.0.0.1': 3000}, 'tg/admin': {'10.0.0.1': 3001}}",
      "{'tg/api': {}, 'tg/admin': {}} []",
    ]);
  });

  it('gives a container a session of the task role of its task definition, and test credentials without one', () => {
    const printed = python(FAKE_ECS, [
      'from ecs_agent import EcsAgent',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service',
      'api = {"name": "api", "image": "api"}',
      'backend = Backend([Definition("td:1", [api], task_role_arn="arn:aws:iam::000000000000:role/dev-api-task"), Definition("td:2", [api])])',
      'engine = Engine()',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), {"aws_endpoint": "http://aws:4566", "network": "nt-emulator"})',
      'backend.services["dev:api"] = Service("api", "td:1", 1)',
      'backend.services["dev:job"] = Service("job", "td:2", 1)',
      'agent.reconcile()',
      'for item in sorted(engine.containers_by_id.values(), key=lambda item: item["Names"]):',
      '    print(sorted(entry for entry in item["Spec"]["Env"] if entry.startswith(("AWS_ACCESS", "AWS_SECRET", "AWS_SESSION"))))',
    ]).split('\n');

    assert.deepEqual(printed, [
      "['AWS_ACCESS_KEY_ID=ASIAdev-api-task', 'AWS_SECRET_ACCESS_KEY=secret', 'AWS_SESSION_TOKEN=ecs-task']",
      "['AWS_ACCESS_KEY_ID=000000000000', 'AWS_SECRET_ACCESS_KEY=test']",
    ]);
  });

  it('assumes a task role in the STS of the account of the role', () => {
    const printed = python({}, [
      'from ecs_agent import TaskSecrets',
      'class Client:',
      '    def __init__(self, service, **settings):',
      '        self.service, self.settings = service, settings',
      '    def assume_role(self, **arguments):',
      '        print(self.service, self.settings["aws_access_key_id"], self.settings["region_name"], sorted(arguments.items()))',
      '        return {"Credentials": {"AccessKeyId": "ASIA1", "SecretAccessKey": "s", "SessionToken": "t"}}',
      'print(TaskSecrets("http://aws:4566", Client).role("arn:aws:iam::111111111111:role/dev-api-task", "eu-west-1", "ecs-task"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      "sts 111111111111 eu-west-1 [('DurationSeconds', 43200), ('RoleArn', 'arn:aws:iam::111111111111:role/dev-api-task'), ('RoleSessionName', 'ecs-task')]",
      "{'AWS_ACCESS_KEY_ID': 'ASIA1', 'AWS_SECRET_ACCESS_KEY': 's', 'AWS_SESSION_TOKEN': 't'}",
    ]);
  });

  it('registers each service container in the VPC Lattice target groups of its service at the port of its port mapping', () => {
    const printed = python(FAKE_ECS, [
      'from ecs_agent import EcsAgent, LatticeTargets',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service',
      'class Group:',
      '    def __init__(self, id):',
      '        self.id, self.arn = id, "arn:aws:vpc-lattice:us-east-1:000000000000:targetgroup/" + id',
      'class Lattice:',
      '    def __init__(self):',
      '        self.target_groups = {"tg-1": Group("tg-1")}',
      'lattice = Lattice()',
      'api = {"name": "api", "image": "api", "portMappings": [{"name": "http", "containerPort": 3000}, {"name": "lattice", "containerPort": 3100}]}',
      'backend = Backend([Definition("td:1", [api])])',
      'engine = Engine()',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), {"aws_endpoint": "http://aws:4566", "network": "nt-emulator"}, None, LatticeTargets({"000000000000": {"us-east-1": lattice}}))',
      'service = Service("api", "td:1", 2)',
      'service.vpc_lattice_configurations = [{"roleArn": "r", "targetGroupArn": lattice.target_groups["tg-1"].arn, "portName": "lattice"}]',
      'backend.services["dev:api"] = service',
      'agent.reconcile()',
      'print(sorted(lattice.target_groups["tg-1"]._targets.values(), key=lambda item: item["id"]))',
      'service.desired_count = 1',
      'agent.reconcile()',
      'print(list(lattice.target_groups["tg-1"]._targets.values()))',
      'service.status = "INACTIVE"',
      'agent.reconcile()',
      'print(lattice.target_groups["tg-1"]._targets)',
    ]).split('\n');

    assert.deepEqual(printed, [
      "[{'id': '10.0.0.1', 'port': 3100}, {'id': '10.0.0.2', 'port': 3100}]",
      "[{'id': '10.0.0.1', 'port': 3100}]",
      '{}',
    ]);
  });

  it('relays the public endpoints of the AWS APIs to the router, virtual-hosted S3 in path style', () => {
    const printed = python({}, [
      'import socket, threading',
      'from dataplane.aws_endpoints import AwsEndpoints',
      'from dataplane.http import HttpRequestHead',
      'server = socket.socket()',
      'server.bind(("127.0.0.1", 0))',
      'server.listen(1)',
      'received = []',
      'def router():',
      '    connection, _ = server.accept()',
      '    received.append(connection.recv(4096))',
      '    connection.sendall(b"HTTP/1.1 200 OK\\r\\nContent-Length: 2\\r\\n\\r\\nok")',
      '    connection.close()',
      'threading.Thread(target=router, daemon=True).start()',
      'plane = AwsEndpoints(f"http://127.0.0.1:{server.getsockname()[1]}")',
      'for name in ("s3.us-east-1.amazonaws.com", "logs.us-east-1.amazonaws.com.", "dev-1.us-east-1.elb.amazonaws.com", "abc.execute-api.us-east-1.amazonaws.com", "localhost.localstack.cloud", "example.com"):',
      '    print(name, plane.owns(name))',
      'print(sorted(plane.ports()))',
      'request = HttpRequestHead("GET", "/o2_test/check.txt?x=1", "HTTP/1.1", [("Host", "logs-bucket.s3.us-east-1.amazonaws.com")])',
      'print(plane.path_style(request).target)',
      'print(plane.path_style(HttpRequestHead("GET", "/bucket/key", "HTTP/1.1", [("Host", "s3.us-east-1.amazonaws.com")])).target)',
      'client, inner = socket.socketpair()',
      'plane.answer(inner, request, b"", "10.0.0.9", 443, True)',
      'inner.close()',
      'print(client.recv(4096).split(b"\\r\\n")[0].decode(), received[0].split(b"\\r\\n")[0].decode())',
    ]).split('\n');

    assert.deepEqual(printed, [
      's3.us-east-1.amazonaws.com True',
      'logs.us-east-1.amazonaws.com. True',
      'dev-1.us-east-1.elb.amazonaws.com False',
      'abc.execute-api.us-east-1.amazonaws.com False',
      'localhost.localstack.cloud False',
      'example.com False',
      '[80, 443]',
      '/logs-bucket/o2_test/check.txt?x=1',
      '/bucket/key',
      'HTTP/1.1 200 OK GET /logs-bucket/o2_test/check.txt?x=1 HTTP/1.1',
    ]);
  });

  it('ships the output of a container to the stream of its task once, as the awslogs driver does', () => {
    const printed = python({}, [
      'from ecs_agent import ContainerLogs',
      'frame = lambda kind, text: bytes([kind, 0, 0, 0]) + len(text).to_bytes(4, "big") + text',
      'first = frame(1, b"2026-12-08T10:00:00.500000000Z started\\n") + frame(2, b"2026-12-08T05:00:01-05:00 failed\\n")',
      'second = frame(2, b"2026-12-08T05:00:01-05:00 failed\\n") + frame(2, b"2026-12-08T05:00:01-05:00 exiting\\n")',
      'class Engine:',
      '    def __init__(self):',
      '        self.since = []',
      '        self.outputs = [first, second, second]',
      '    def logs(self, container, since):',
      '        self.since.append(since)',
      '        return self.outputs.pop(0)',
      'class Missing(Exception):',
      '    pass',
      'class Client:',
      '    class exceptions:',
      '        ResourceAlreadyExistsException = Missing',
      '    def create_log_stream(self, **arguments):',
      '        print("stream", arguments["logGroupName"], arguments["logStreamName"])',
      '    def put_log_events(self, **arguments):',
      '        print("events", [(item["timestamp"], item["message"]) for item in arguments["logEvents"]])',
      'class Secrets:',
      '    def client(self, service, account, region):',
      '        print("client", service, account, region)',
      '        return Client()',
      'class Definition:',
      '    container_definitions = [{"name": "app", "essential": True, "logConfiguration": {"logDriver": "awslogs", "options": {"awslogs-group": "/ecs/dev/identity-one-off", "awslogs-stream-prefix": "seed"}}}]',
      'engine = Engine()',
      'logs = ContainerLogs(engine, Secrets())',
      'logs.ship("c1", Definition(), "000000000000", "us-east-1", "task-1")',
      'logs.ship("c1", Definition(), "000000000000", "us-east-1", "task-1")',
      'logs.ship("c1", Definition(), "000000000000", "us-east-1", "task-1")',
      'print(engine.since)',
      'print(ContainerLogs.lines(b"plain line\\n"), ContainerLogs.event("not a time"))',
      'print(ContainerLogs.options({"logConfiguration": {"logDriver": "json-file"}}), ContainerLogs.stream({}, "app", "task-2"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      'client logs 000000000000 us-east-1',
      'stream /ecs/dev/identity-one-off seed/app/task-1',
      "events [(1796724000500, 'started'), (1796724001000, 'failed')]",
      'client logs 000000000000 us-east-1',
      "events [(1796724001000, 'exiting')]",
      '[0, 1796724001, 1796724001]',
      "['plain line'] None",
      'None task-2',
    ]);
  });

  it('checks a SigV4 signature with the secret of its key, as the AWS test suite signs get-vanilla', () => {
    const printed = python({}, [
      'import datetime',
      'from dataplane.http import HttpRequestHead',
      'from dataplane.sigv4 import SigV4Request, SigV4Verifier',
      'authorization = "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31"',
      'request = HttpRequestHead("GET", "/", "HTTP/1.1", [("Host", "example.amazonaws.com"), ("X-Amz-Date", "20150830T123600Z"), ("Authorization", authorization)])',
      'signature = SigV4Request.parse(authorization)',
      'secret = "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY"',
      'now = datetime.datetime(2015, 8, 30, 12, 40, tzinfo=datetime.timezone.utc)',
      'verifier = SigV4Verifier()',
      'print(signature.access_key_id, signature.service, signature.signed_headers)',
      'print(verifier.problem(request, b"", signature, secret, now))',
      'print(verifier.problem(request, b"", signature, "another secret", now))',
      'print(verifier.problem(request, b"", signature, secret, now + datetime.timedelta(hours=1)))',
      'request.headers[0] = ("Host", "other.amazonaws.com")',
      'print(verifier.problem(request, b"", signature, secret, now))',
      'print(SigV4Request.parse("Bearer x"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      "AKIDEXAMPLE service ['host', 'x-amz-date']",
      'None',
      'the signature does not match',
      'the signature is not current',
      'the signature does not match',
      'None',
    ]);
  });

  it('evaluates the auth policies of the platform and service stacks as IAM does', () => {
    const printed = python({}, [
      'from dataplane.auth_policies import AuthPolicies',
      'network = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"AWS": ["*"]}, "Action": ["vpc-lattice-svcs:Invoke"], "Resource": ["*"], "Condition": {"StringEquals": {"aws:PrincipalAccount": ["000000000000"]}}}]}',
      'service = {"Statement": [{"Effect": "Allow", "Principal": "*", "Action": "vpc-lattice-svcs:Invoke", "Resource": "arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-1/*", "Condition": {"ArnLike": {"aws:PrincipalArn": ["arn:aws:iam::000000000000:role/dev-identity-*"]}}}]}',
      'denied = {"Statement": [service["Statement"][0], {"Effect": "Deny", "Principal": "*", "Action": "vpc-lattice-svcs:*", "Resource": "*", "Condition": {"StringEquals": {"vpc-lattice-svcs:RequestMethod": "DELETE"}}}]}',
      'caller = lambda role, account="000000000000", method="POST": {"aws:PrincipalArn": f"arn:aws:iam::{account}:role/{role}", "aws:PrincipalAccount": account, "vpc-lattice-svcs:RequestMethod": method}',
      'resource = "arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-1/internal/calls/x"',
      'print(AuthPolicies.allows(network, caller("dev-identity-api-task"), "vpc-lattice-svcs:Invoke", resource), AuthPolicies.allows(network, caller("x", "111111111111"), "vpc-lattice-svcs:Invoke", resource))',
      'print(AuthPolicies.allows(service, caller("dev-identity-api-task"), "vpc-lattice-svcs:Invoke", resource), AuthPolicies.allows(service, caller("dev-billing-api-task"), "vpc-lattice-svcs:Invoke", resource))',
      'print(AuthPolicies.allows(service, caller("dev-identity-api-task"), "vpc-lattice-svcs:Invoke", "arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-2/x"))',
      'print(AuthPolicies.allows(denied, caller("dev-identity-api-task"), "vpc-lattice-svcs:Invoke", resource), AuthPolicies.allows(denied, caller("dev-identity-api-task", method="DELETE"), "vpc-lattice-svcs:Invoke", resource))',
    ]).split('\n');

    assert.deepEqual(printed, [
      'True False',
      'True False',
      'False',
      'True False',
    ]);
  });

  it('serves a VPC Lattice service: refuses an unsigned or unallowed call, forwards an allowed one with its identity, and invokes a Lambda target', () => {
    const printed = python({}, [
      'import datetime, hashlib, hmac, json',
      'from dataplane.http import HttpExchange, HttpRequestHead',
      'from dataplane.lattice import LatticeServices',
      'from dataplane.sigv4 import SigV4Verifier',
      'class Item:',
      '    def __init__(self, **values):',
      '        self.__dict__.update(values)',
      'class Dns:',
      '    domain_name = "dev-identity-0123456789abcdef0.abc1234.vpc-lattice-svcs.us-east-1.on.aws"',
      'service = Item(id="svc-0123456789abcdef0", arn="arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-0123456789abcdef0", auth_type="AWS_IAM", dns_entry=Dns(), custom_domain_name="")',
      'network = Item(id="sn-1", arn="arn:aws:vpc-lattice:us-east-1:000000000000:servicenetwork/sn-1", auth_type="AWS_IAM")',
      'listener = Item(id="listener-1", arn=service.arn + "/listener/listener-1", service_identifier=service.id, port=443, default_action={"fixedResponse": {"statusCode": 404}})',
      'ip = Item(id="tg-1", arn="arn:tg-1", type="IP", config={"port": 3100, "protocol": "HTTP"}, _targets={("10.0.0.5", 3100): {"id": "10.0.0.5", "port": 3100}})',
      'fn = Item(id="tg-2", arn="arn:tg-2", type="LAMBDA", config={}, _targets={("f", None): {"id": "arn:aws:lambda:us-east-1:000000000000:function:dev-tasks-api"}})',
      'rules = {"rule-1": Item(listener_identifier="listener-1", priority=1, match={"httpMatch": {"pathMatch": {"caseSensitive": True, "match": {"prefix": "/internal/calls/"}}}}, action={"forward": {"targetGroups": [{"targetGroupIdentifier": "tg-1", "weight": 100}]}}),',
      '         "rule-2": Item(listener_identifier="listener-1", priority=2, match={"httpMatch": {"method": "GET", "pathMatch": {"match": {"exact": "/fn"}}}}, action={"forward": {"targetGroups": [{"targetGroupIdentifier": "tg-2", "weight": 100}]}})}',
      'allow = lambda pattern: Item(policy=json.dumps({"Statement": [{"Effect": "Allow", "Principal": "*", "Action": "vpc-lattice-svcs:Invoke", "Resource": "*", "Condition": {"ArnLike": {"aws:PrincipalArn": pattern}}}]}))',
      'backend = Item(region_name="us-east-1", services={service.id: service}, service_networks={"sn-1": network}, service_network_service_associations={"a": Item(service_network_id="sn-1", service_id=service.id)},',
      '               listeners={"listener-1": listener}, rules=rules, target_groups={"tg-1": ip, "tg-2": fn}, auth_policies={"sn-1": allow("arn:aws:iam::000000000000:role/*"), service.id: allow("arn:aws:iam::000000000000:role/dev-billing-*")})',
      'class Sessions:',
      '    def session(self, key):',
      '        roles = {"ASIABILLING": "dev-billing-api-task", "ASIATASKS": "dev-tasks-api-task"}',
      '        role = roles.get(key)',
      '        return role and {"arn": f"arn:aws:sts::000000000000:assumed-role/{role}/ecs-task", "roleArn": f"arn:aws:iam::000000000000:role/{role}", "accountId": "000000000000", "sessionName": "ecs-task", "secretAccessKey": "s3cret", "sessionToken": "token-" + key}',
      'class Invoker:',
      '    def invoke(self, uri, event):',
      '        print("invoke", uri, event["method"], event["path"], event["headers"].get("x-amzn-lattice-identity"), event["requestContext"]["identity"]["principal"], event["requestContext"]["targetGroupArn"])',
      '        return {"statusCode": 201, "headers": {"content-type": "text/plain"}, "body": "made", "isBase64Encoded": False}',
      'now = datetime.datetime(2026, 12, 8, 12, 0, tzinfo=datetime.timezone.utc)',
      'lattice = LatticeServices({"000000000000": {"us-east-1": backend}}, Sessions(), Invoker(), clock=lambda: now.timestamp())',
      'host = Dns.domain_name',
      'def signed(method, path, key, extra=()):',
      '    stamp = now.strftime("%Y%m%dT%H%M%SZ")',
      '    headers = [("Host", host), ("X-Amz-Date", stamp), ("X-Amz-Security-Token", "token-" + key), ("X-Amz-Content-Sha256", "UNSIGNED-PAYLOAD"), *extra]',
      '    names = sorted(name.lower() for name, _ in headers)',
      '    canonical = "\\n".join([method, path, "", "".join(f"{name}:{dict((k.lower(), v) for k, v in headers)[name]}\\n" for name in names), ";".join(names), "UNSIGNED-PAYLOAD"])',
      '    scope = f"{stamp[:8]}/us-east-1/vpc-lattice-svcs/aws4_request"',
      '    text = "\\n".join(["AWS4-HMAC-SHA256", stamp, scope, hashlib.sha256(canonical.encode()).hexdigest()])',
      '    signature = hmac.new(SigV4Verifier.key("s3cret", stamp[:8], "us-east-1", "vpc-lattice-svcs"), text.encode(), hashlib.sha256).hexdigest()',
      '    return HttpRequestHead(method, path, "HTTP/1.1", headers + [("Authorization", f"AWS4-HMAC-SHA256 Credential={key}/{scope}, SignedHeaders={\';\'.join(names)}, Signature={signature}")])',
      'class Connection:',
      '    def __init__(self):',
      '        self.sent = b""',
      '    def sendall(self, data):',
      '        self.sent += data',
      '    def status(self):',
      '        return self.sent.split(b"\\r\\n")[0].decode() + " | " + self.sent.split(b"\\r\\n\\r\\n", 1)[1].decode().strip()',
      'upstream_sent = []',
      'class Upstream(Connection):',
      '    def close(self):',
      '        upstream_sent.append(self.sent.decode())',
      'HttpExchange.connect = staticmethod(lambda host, port, tls=False, server_name=None: (print("connect", host, port, tls), Upstream())[1])',
      'HttpExchange.splice = staticmethod(lambda first, second, idle=0: None)',
      'def call(request, body=b""):',
      '    connection = Connection()',
      '    lattice.answer(connection, request, body, "10.0.0.9", 443, True)',
      '    return connection',
      'print(lattice.serves(host), lattice.serves("other.on.aws"), lattice.ports())',
      'print(call(HttpRequestHead("POST", "/internal/calls/x", "HTTP/1.1", [("Host", host), ("Content-Length", "0")])).status())',
      'print(call(signed("POST", "/internal/calls/x", "ASIATASKS")).status())',
      'print(call(signed("POST", "/internal/calls/x", "ASIANOBODY")).status())',
      'call(signed("POST", "/internal/calls/x", "ASIABILLING", [("x-amzn-lattice-identity", "Principal=forged"), ("Content-Length", "2")]), b"{}")',
      'head = upstream_sent[-1]',
      'print([line for line in head.split("\\r\\n") if line.lower().startswith("x-amzn-lattice")])',
      'print(call(signed("GET", "/fn", "ASIABILLING")).status())',
      'print(call(signed("GET", "/other", "ASIABILLING")).sent.split(b"\\r\\n")[0].decode())',
      'service.auth_type = "NONE"; network.auth_type = "NONE"',
      'call(HttpRequestHead("POST", "/internal/calls/y", "HTTP/1.1", [("Host", host), ("Content-Length", "0"), ("x-amzn-lattice-identity", "Principal=forged")]))',
      'print([line for line in upstream_sent[-1].split("\\r\\n") if line.lower().startswith("x-amzn-lattice-identity")])',
    ]).split('\n');

    assert.deepEqual(printed, [
      'True False {443}',
      'HTTP/1.1 403 Forbidden | AccessDeniedException: the request is not signed',
      'HTTP/1.1 403 Forbidden | AccessDeniedException: no auth policy of arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-0123456789abcdef0 allows arn:aws:sts::000000000000:assumed-role/dev-tasks-api-task/ecs-task',
      'HTTP/1.1 403 Forbidden | AccessDeniedException: the access key is not one STS issued',
      'connect 10.0.0.5 3100 False',
      "['x-amzn-lattice-target: serviceArn=arn:aws:vpc-lattice:us-east-1:000000000000:service/svc-0123456789abcdef0; serviceNetworkArn=arn:aws:vpc-lattice:us-east-1:000000000000:servicenetwork/sn-1; targetGroupArn=arn:tg-1', 'x-amzn-lattice-identity: Principal=arn:aws:sts::000000000000:assumed-role/dev-billing-api-task/ecs-task; SessionName=ecs-task; Type=AWSIAM']",
      'invoke arn:aws:lambda:us-east-1:000000000000:function:dev-tasks-api GET /fn None arn:aws:sts::000000000000:assumed-role/dev-billing-api-task/ecs-task arn:tg-2',
      'HTTP/1.1 201 Created | made',
      'HTTP/1.1 404 Not Found',
      'connect 10.0.0.5 3100 False',
      '[]',
    ]);
  });

  it('names each VPC Lattice service of Moto as VPC Lattice does', () => {
    const printed = python(
      {
        'moto/vpclattice/models.py': [
          'class Dns:',
          '    def __init__(self, domain_name):',
          '        self.domain_name = domain_name',
          'class VPCLatticeService:',
          '    def __init__(self, region, account_id, auth_type, certificate_arn, client_token, custom_domain_name, name, tags):',
          '        self.id = "svc-1b2c3d4e-5f6a-7b8"',
          '        self.custom_domain_name = custom_domain_name or ""',
          '        self.dns_entry = Dns(custom_domain_name or f"{self.id}.{region}.vpclattice.amazonaws.com")',
        ].join('\n'),
      },
      [
        'import re',
        'from vpc_lattice import VpcLatticeServiceNames',
        'VpcLatticeServiceNames.install()',
        'from moto.vpclattice.models import VPCLatticeService',
        'service = VPCLatticeService("us-east-1", "000000000000", "AWS_IAM", None, "t", None, "dev-identity", {})',
        'print(bool(re.fullmatch(r"svc-[0-9a-f]{17}", service.id)), service.arn == "arn:aws:vpc-lattice:us-east-1:000000000000:service/" + service.id)',
        'print(service.dns_entry.domain_name == VpcLatticeServiceNames.domain("dev-identity", service.id, "000000000000", "us-east-1"), re.sub(r"[0-9a-f]{17}", "<id>", service.dns_entry.domain_name))',
        'print(VPCLatticeService("us-east-1", "000000000000", "AWS_IAM", None, "t", "identity.internal.test", "dev-identity", {}).dns_entry.domain_name)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      'True True',
      'True dev-identity-<id>.0ddd4c6.vpc-lattice-svcs.us-east-1.on.aws',
      'identity.internal.test',
    ]);
  });

  it('checks the targets of a target group as ELB does: initial, healthy on the first pass, unhealthy past the threshold, and back', () => {
    const printed = python(
      {
        'moto/elbv2/models.py': [
          'class FakeHealthStatus:',
          '    def __init__(self, id, port, health_port, status, reason=None, description=None):',
          '        self.instance_id, self.port, self.status, self.reason, self.description = id, port, status, reason, description',
          'class FakeTargetGroup:',
          '    def __init__(self, arn, targets, **values):',
          '        self.arn, self.targets, self.port, self.protocol, self.target_type = arn, targets, 8080, "HTTP", "ip"',
          '        self.health_check_enabled, self.health_check_protocol, self.health_check_port, self.health_check_path = True, "HTTP", "traffic-port", "/ready"',
          '        self.health_check_interval_seconds, self.health_check_timeout_seconds = 30, 5',
          '        self.healthy_threshold_count, self.unhealthy_threshold_count, self.matcher = "3", "2", {"HttpCode": "200-399"}',
          '        self.__dict__.update(values)',
          '    def health_for(self, target, ec2_backend):',
          '        t = self.targets[target["Id"]]',
          '        return FakeHealthStatus(t["Id"], t["Port"], None, "healthy")',
        ].join('\n'),
      },
      [
        'from dataplane.target_health import HealthMatcher, TargetHealth',
        'from moto.elbv2.models import FakeTargetGroup',
        'print([HealthMatcher.accepts(m, c) for m, c in (({"HttpCode": "200"}, 200), ({"HttpCode": "200,202"}, 202), ({"HttpCode": "200-399"}, 302), ({"HttpCode": "200-399"}, 500), (None, 204))])',
        'now = [0.0]',
        'group = FakeTargetGroup("tg/api", {"10.0.0.1": {"Id": "10.0.0.1", "Port": 3000}})',
        'class Backend:',
        '    target_groups = {"tg/api": group}',
        'health = TargetHealth({"0": {"us-east-1": Backend()}}, clock=lambda: now[0])',
        'health.install()',
        'answers = iter([200, 500, None, 200, 204, 200])',
        'probes = []',
        'health.probe = lambda g, t: (probes.append((t["Id"], t["Port"])), next(answers))[1]',
        'state = lambda: (lambda h: (h.status, h.reason))(group.health_for({"Id": "10.0.0.1"}, None))',
        'print(state())',
        'seen = []',
        'for step in range(6):',
        '    health.round()',
        '    seen.append(state())',
        '    health.round()',
        '    now[0] += 5',
        'print(seen)',
        'print(len(probes), probes[0], TargetHealth.shared is health, health.healthy(group, "10.0.0.1", 3000))',
        'group.targets.clear()',
        'health.round()',
        'print(health.states)',
      ],
    ).split('\n');

    assert.deepEqual(printed, [
      '[True, True, True, False, False]',
      "('initial', 'Elb.RegistrationInProgress')",
      "[('healthy', None), ('healthy', None), ('unhealthy', 'Target.Timeout'), ('unhealthy', 'Target.Timeout'), ('unhealthy', 'Target.Timeout'), ('healthy', None)]",
      "6 ('10.0.0.1', 3000) True True",
      '{}',
    ]);
  });

  it('counts a service container as running only while it is healthy in the target groups of its service', () => {
    const printed = python(FAKE_ECS, [
      'from dataplane.target_health import TargetHealth',
      'from ecs_agent import EcsAgent, LoadBalancerTargets',
      'from fake_ecs import Backend, Definition, Engine, Secrets, Service',
      'class Group:',
      '    arn = "tg/api"',
      'class Balancers:',
      '    target_groups = {"tg/api": Group()}',
      '    def register_targets(self, arn, targets):',
      '        pass',
      '    def deregister_targets(self, arn, targets):',
      '        pass',
      'healthy = set()',
      'class Checker:',
      '    def checked(self, group):',
      '        return True',
      '    def healthy(self, group, address, port):',
      '        return address in healthy',
      'TargetHealth.shared = Checker()',
      'backend = Backend([Definition("td:1", [{"name": "api", "image": "api"}])])',
      'engine = Engine()',
      'agent = EcsAgent({"000000000000": {"us-east-1": backend}}, engine, Secrets(), {"aws_endpoint": "http://aws:4566", "network": "nt-emulator"}, LoadBalancerTargets({"000000000000": {"us-east-1": Balancers()}}))',
      'service = Service("api", "td:1", 2)',
      'service.load_balancers = [{"targetGroupArn": "tg/api", "containerName": "api", "containerPort": 3000}]',
      'backend.services["dev:api"] = service',
      'agent.reconcile()',
      'print(service._emulator_running)',
      'healthy.add("10.0.0.1")',
      'agent.reconcile()',
      'print(service._emulator_running)',
      'healthy.add("10.0.0.2")',
      'agent.reconcile()',
      'print(service._emulator_running)',
    ]).split('\n');

    assert.deepEqual(printed, ['0', '1', '2']);
  });

  it('answers the DNS names of the data planes with the address of Moto and forwards every other query', () => {
    const printed = python({}, [
      'import struct',
      'from dataplane.dns import EmulatorDns',
      'def query(name, kind):',
      '    labels = b"".join(bytes([len(part)]) + part.encode() for part in name.split("."))',
      '    return struct.pack("!HHHHHH", 7, 0x0100, 1, 0, 0, 0) + labels + b"\\x00" + struct.pack("!HH", kind, 1)',
      'class Forwarding(EmulatorDns):',
      '    def forward(self, packet):',
      '        return b"forwarded " + packet[12:20]',
      'dns = Forwarding(lambda name: "10.89.3.24" if name.endswith(".elb.amazonaws.com") else None, "10.89.3.1")',
      'answer = dns.handle(query("Probe-1.us-east-1.ELB.amazonaws.com", 1))',
      'identifier, flags, questions, answers = struct.unpack("!HHHH", answer[:8])',
      'print(identifier, hex(flags), questions, answers, ".".join(str(item) for item in answer[-4:]), struct.unpack("!I", answer[-10:-6])[0])',
      'answer = dns.handle(query("probe-1.us-east-1.elb.amazonaws.com", 28))',
      'print(struct.unpack("!HHHH", answer[:8])[3])',
      'print(dns.handle(query("postgres.dns.podman", 1)))',
      'print(dns.handle(b"\\x00\\x01"))',
      'print(EmulatorDns.upstream_of("/dev/null"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      '7 0x8580 1 1 10.89.3.24 5',
      '0',
      "b'forwarded \\x08postgre'",
      'None',
      '127.0.0.11',
    ]);
  });

  it('chooses the rule of a listener by priority with the conditions of ELB, the default rule last', () => {
    const printed = python({}, [
      'from dataplane.http import HttpRequestHead',
      'from dataplane.load_balancers import ListenerRules',
      'class Action:',
      '    def __init__(self, name, kind="forward", order=1):',
      '        self.type, self.name, self.data = kind, name, {"Order": order}',
      'class Rule:',
      '    def __init__(self, priority, conditions, actions, default=False):',
      '        self.priority, self.conditions, self.actions, self.is_default = priority, conditions, actions, default',
      'class Listener:',
      '    def __init__(self, rules):',
      '        self.rules = {str(index): rule for index, rule in enumerate(rules)}',
      'listener = Listener([',
      '    Rule("default", [], [Action("default")], True),',
      '    Rule("30", [{"Field": "path-pattern", "PathPatternConfig": {"Values": ["/api/*"]}}], [Action("api")]),',
      '    Rule("5", [{"Field": "host-header", "HostHeaderConfig": {"Values": ["*.Example.com"]}}, {"Field": "path-pattern", "Values": ["/api/v?/*"]}], [Action("auth", "authenticate-oidc", 1), Action("versioned", "forward", 2)]),',
      '    Rule("10", [{"Field": "http-header", "HttpHeaderConfig": {"HttpHeaderName": "X-Origin-Verify", "Values": ["s3cr*"]}}], [Action("verified")]),',
      '    Rule("20", [{"Field": "http-request-method", "HttpRequestMethodConfig": {"Values": ["DELETE"]}}], [Action("delete")]),',
      '    Rule("25", [{"Field": "query-string", "QueryStringConfig": {"Values": [{"Key": "debug", "Value": "t*"}]}}], [Action("debug")]),',
      '    Rule("28", [{"Field": "source-ip", "SourceIpConfig": {"Values": ["192.168.0.0/16"]}}], [Action("office")]),',
      '])',
      'def request(method, target, headers):',
      '    return HttpRequestHead(method, target, "HTTP/1.1", headers)',
      'rules = ListenerRules()',
      'cases = [',
      '    (request("GET", "/api/v1/users", [("Host", "app.example.com:443")]), "10.0.0.1"),',
      '    (request("GET", "/api/v10/users", [("Host", "app.example.com")]), "10.0.0.1"),',
      '    (request("GET", "/other", [("Host", "x"), ("x-origin-verify", "S3CRET")]), "10.0.0.1"),',
      '    (request("DELETE", "/API/x", [("Host", "x")]), "10.0.0.1"),',
      '    (request("GET", "/x?debug=true", [("Host", "x")]), "10.0.0.1"),',
      '    (request("GET", "/x", [("Host", "x")]), "192.168.4.2"),',
      '    (request("GET", "/x", [("Host", "x")]), "10.0.0.1"),',
      ']',
      'print([rules.terminal(listener, item, source).name for item, source in cases])',
    ]);

    assert.equal(
      printed,
      "['versioned', 'api', 'verified', 'delete', 'debug', 'office', 'default']",
    );
  });
  it('serves load balancers and HTTP APIs: rules, targets over HTTP and TLS, redirects, fixed responses, Route 53 aliases, authorizers, VPC links and Lambda', () => {
    const tls = mkdtempSync(join(tmpdir(), 'nt-alb-'));
    try {
      execFileSync(
        'openssl',
        [
          'req',
          '-x509',
          '-newkey',
          'ec',
          '-pkeyopt',
          'ec_paramgen_curve:prime256v1',
          '-nodes',
          '-keyout',
          join(tls, 'key.pem'),
          '-out',
          join(tls, 'cert.pem'),
          '-days',
          '1',
          '-subj',
          '/CN=alb.test',
          '-addext',
          'subjectAltName=DNS:alb.test',
        ],
        { stdio: 'ignore' },
      );
      const printed = python(
        {
          'tls/cert.pem': readFileSync(join(tls, 'cert.pem'), 'utf8'),
          'tls/key.pem': readFileSync(join(tls, 'key.pem'), 'utf8'),
        },
        [
          'import http.client, http.server, json, os, socket, ssl, threading',
          'from dataplane.frontend import Frontend',
          'from dataplane.load_balancers import LoadBalancerDirectory, LoadBalancers',
          'folder = os.path.join(sys.path[0], "tls")',
          'class Target(http.server.BaseHTTPRequestHandler):',
          '    def do_GET(self):',
          '        seen = {key: self.headers[key] for key in ("Host", "X-Forwarded-For", "X-Forwarded-Proto", "X-Forwarded-Port", "Connection")}',
          '        body = json.dumps(dict(seen, path=self.path, by=self.server.name)).encode()',
          '        self.send_response(200)',
          '        self.send_header("Content-Length", str(len(body)))',
          '        self.end_headers()',
          '        self.wfile.write(body)',
          '    def log_message(self, *arguments):',
          '        pass',
          'targets = []',
          'for name in ("one", "two"):',
          '    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Target)',
          '    server.name = name',
          '    threading.Thread(target=server.serve_forever, daemon=True).start()',
          '    targets.append(server.server_address[1])',
          'probe = socket.socket()',
          'probe.bind(("127.0.0.1", 0))',
          'port = probe.getsockname()[1]',
          'probe.close()',
          'class Action:',
          '    def __init__(self, data):',
          '        self.data, self.type = data, data["Type"]',
          'class Rule:',
          '    def __init__(self, priority, path, action):',
          '        self.priority, self.is_default, self.actions = priority, path is None, [Action(action)]',
          '        self.conditions = [] if path is None else [{"Field": "path-pattern", "PathPatternConfig": {"Values": [path]}}]',
          'class Listener:',
          '    protocol = "HTTP"',
          '    def __init__(self, port, rules):',
          '        self.port, self.rules = str(port), {str(index): rule for index, rule in enumerate(rules)}',
          'class Group:',
          '    def __init__(self, arn, targets):',
          '        self.arn, self.protocol = arn, "HTTP"',
          '        self.targets = {f"127.0.0.1:{item}": {"Id": "127.0.0.1", "Port": item} for item in targets}',
          'class Balancer:',
          '    dns_name = "alb.test"',
          '    listeners = {"l": Listener(port, [',
          '        Rule("default", None, {"Type": "fixed-response", "FixedResponseConfig": {"StatusCode": "404", "ContentType": "text/plain", "MessageBody": "nothing here"}}),',
          '        Rule("10", "/api/*", {"Type": "forward", "ForwardConfig": {"TargetGroups": [{"TargetGroupArn": "tg/api", "Weight": 1}, {"TargetGroupArn": "tg/empty", "Weight": 0}]}}),',
          '        Rule("20", "/old", {"Type": "redirect", "RedirectConfig": {"Protocol": "HTTPS", "Port": "443", "Path": "/api/new", "StatusCode": "HTTP_302"}}),',
          '        Rule("30", "/empty", {"Type": "forward", "TargetGroupArn": "tg/empty"}),',
          '        Rule("40", "/down", {"Type": "forward", "TargetGroupArn": "tg/down"}),',
          '    ])}',
          'class Backend:',
          '    load_balancers = {"lb": Balancer()}',
          '    target_groups = {"tg/api": Group("tg/api", targets), "tg/empty": Group("tg/empty", []), "tg/down": Group("tg/down", [1])}',
          'class Certificates:',
          '    names = []',
          '    def issue(self, name):',
          '        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)',
          '        context.load_cert_chain(os.path.join(folder, "cert.pem"), os.path.join(folder, "key.pem"))',
          '        return context',
          '    def context(self, name):',
          '        self.names.append(name)',
          '        return self.issue(name)',
          'certificates = Certificates()',
          'from dataplane.http_apis import HttpApis',
          'class Item:',
          '    def __init__(self, **fields):',
          '        self.__dict__.update(fields)',
          'invocations = []',
          'class Invoker:',
          '    def invoke(self, uri, event):',
          '        invocations.append(uri.split(":")[-1].split("/")[0])',
          '        if uri == "auth":',
          '            return {"isAuthorized": event["identitySource"] == ["s3cret"], "context": {"via": event["routeKey"]}}',
          '        body = {"path": event["rawPath"], "params": event.get("pathParameters"), "body": event.get("body"), "query": event.get("queryStringParameters"), "authorizer": event["requestContext"].get("authorizer"), "stage": event["requestContext"]["stage"]}',
          '        return {"statusCode": 201, "headers": {"content-type": "application/json", "x-route": event["routeKey"]}, "cookies": ["a=1"], "body": json.dumps(body)}',
          'apis_backend = Item(account_id="000000000000", region_name="us-east-1")',
          'api = Item(api_id="abc123", protocol_type="HTTP", disable_execute_api_endpoint=False, backend=apis_backend, stages={"$default": Item()},',
          '    authorizers={"az": Item(id="az", name="origin-verify", identity_source=["$request.header.X-Origin-Verify"], authorizer_uri="auth", auth_result_ttl=300, enable_simple_response=True)},',
          '    integrations={',
          '        "vpc": Item(id="vpc", integration_type="HTTP_PROXY", connection_type="VPC_LINK", integration_uri="l", tls_config={"serverNameToVerify": "api.internal.test"}),',
          '        "fn": Item(id="fn", integration_type="AWS_PROXY", connection_type="INTERNET", integration_uri="arn:aws:apigateway:us-east-1:lambda:path/2015-03-31/functions/arn:aws:lambda:us-east-1:000000000000:function:fn/invocations", tls_config=None),',
          '    },',
          '    routes={',
          '        "r1": Item(route_key="ANY /api", target="integrations/vpc", authorization_type="CUSTOM", authorizer_id="az"),',
          '        "r2": Item(route_key="ANY /api/{proxy+}", target="integrations/vpc", authorization_type="CUSTOM", authorizer_id="az"),',
          '        "r3": Item(route_key="POST /fn/{id}", target="integrations/fn", authorization_type="NONE", authorizer_id=None),',
          '    })',
          'apis_backend.apis = {"abc123": api}',
          'load_balancers = LoadBalancers(LoadBalancerDirectory({"000000000000": {"us-east-1": Backend()}}))',
          'apis = HttpApis({"000000000000": {"us-east-1": apis_backend}}, load_balancers, Invoker(), "10.0.0.250", port)',
          'gateway = Frontend([load_balancers, apis], certificates, "127.0.0.1")',
          'gateway.reconcile()',
          'print(sorted(gateway.listening) == [port], gateway.resolve("ALB.test."), gateway.resolve("other.test"))',
          'def get(path, host="alb.test", secure=False):',
          '    if secure:',
          '        context = ssl.create_default_context(cafile=os.path.join(folder, "cert.pem"))',
          '        connection = http.client.HTTPSConnection("127.0.0.1", port, context=context, timeout=10)',
          '        connection.sock = context.wrap_socket(socket.create_connection(("127.0.0.1", port)), server_hostname=host)',
          '    else:',
          '        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=10)',
          '    connection.request("GET", path, headers={"Host": f"{host}:{port}", "X-Forwarded-For": "203.0.113.9"})',
          '    response = connection.getresponse()',
          '    body = response.read().decode()',
          '    connection.close()',
          '    return response.status, response.getheader("Location"), body',
          'first = json.loads(get("/api/users?page=2")[2])',
          'second = json.loads(get("/api/users")[2])',
          'print(first["path"], first["Host"] == f"alb.test:{port}", first["X-Forwarded-For"], first["X-Forwarded-Proto"], first["X-Forwarded-Port"] == str(port), first["Connection"], sorted([first["by"], second["by"]]))',
          'secure = json.loads(get("/api/me", secure=True)[2])',
          'print(secure["X-Forwarded-Proto"], certificates.names)',
          'print(get("/old?x=1"))',
          'print(get("/nothing"))',
          'print(get("/api/users", host="other.test")[0], get("/empty")[0], get("/down")[0])',
          'gateway.aliases = lambda name: "alb.test" if name == "realtime.test" else None',
          'aliased = json.loads(get("/api/users", host="realtime.test")[2])',
          'print(aliased["Host"] == f"realtime.test:{port}", aliased["path"], get("/api/users", host="other.test")[0])',
          'endpoint = "abc123.execute-api.us-east-1.amazonaws.com"',
          'def call(method, path, headers=None, body=None):',
          '    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)',
          '    context.check_hostname = False',
          '    context.verify_mode = ssl.CERT_NONE',
          '    connection = http.client.HTTPSConnection(endpoint, port, context=context, timeout=10)',
          '    connection.sock = context.wrap_socket(socket.create_connection(("127.0.0.1", port)), server_hostname=endpoint)',
          '    connection.request(method, path, body=body, headers=dict({"Host": endpoint, "X-Forwarded-For": "203.0.113.9"}, **(headers or {})))',
          '    response = connection.getresponse()',
          '    answer = response.status, response.getheader("Set-Cookie"), response.getheader("x-route"), response.read().decode()',
          '    connection.close()',
          '    return answer',
          'print(gateway.resolve(endpoint.upper()), gateway.resolve("zzz.execute-api.us-east-1.amazonaws.com"))',
          'through = json.loads(call("GET", "/api/users?page=2", {"X-Origin-Verify": "s3cret"})[3])',
          'print(through["path"], through["Host"], through["X-Forwarded-For"], invocations)',
          'call("GET", "/api", {"X-Origin-Verify": "s3cret"})',
          'print(call("GET", "/api/users")[::3], call("GET", "/api/users", {"X-Origin-Verify": "wrong"})[::3], invocations)',
          'status, cookie, route, body = call("POST", "/fn/42?x=1", {"Content-Type": "text/plain"}, "hi")',
          'print(status, cookie, route, json.loads(body))',
          'print(call("GET", "/elsewhere")[::3], invocations)',
        ],
      ).split('\n');

      assert.deepEqual(printed, [
        'True True False',
        "/api/users?page=2 True 203.0.113.9, 127.0.0.1 http True close ['one', 'two']",
        "https ['alb.test']",
        "(302, 'https://alb.test/api/new?x=1', '')",
        "(404, None, 'nothing here')",
        '404 503 502',
        'True /api/users 404',
        'True False',
        "/api/users?page=2 api.internal.test 203.0.113.9, 127.0.0.1, 10.0.0.250 ['auth']",
        '(401, \'{"message": "Unauthorized"}\') (403, \'{"message": "Forbidden"}\') [\'auth\', \'auth\']',
        "201 a=1 POST /fn/{id} {'path': '/fn/42', 'params': {'id': '42'}, 'body': 'hi', 'query': {'x': '1'}, 'authorizer': None, 'stage': '$default'}",
        "(404, '{\"message\": \"Not Found\"}') ['auth', 'auth', 'fn']",
      ]);
    } finally {
      rmSync(tls, { recursive: true, force: true });
    }
  });
  it('chooses the route of an HTTP API as API Gateway does: literal, then variable, then greedy, a method before ANY', () => {
    const printed = python({}, [
      'from dataplane.http_apis import RouteKeys',
      'class Route:',
      '    def __init__(self, key):',
      '        self.route_key = key',
      'routes = [Route(key) for key in ["ANY /api/{proxy+}", "GET /api/users/{id}", "GET /api/users/me", "ANY /api/users/{id}", "ANY /api", "$default"]]',
      'keys = RouteKeys()',
      'for method, path in [("GET", "/api/users/me"), ("GET", "/api/users/7"), ("PUT", "/api/users/7"), ("GET", "/api/a/b/c"), ("GET", "/api"), ("GET", "/api/"), ("GET", "/other")]:',
      '    route, found = keys.choose(routes, method, path)',
      '    print(route.route_key, found)',
      'print(keys.choose([Route("GET /api/{proxy+}")], "GET", "/api"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      'GET /api/users/me {}',
      "GET /api/users/{id} {'id': '7'}",
      "ANY /api/users/{id} {'id': '7'}",
      "ANY /api/{proxy+} {'proxy': 'a/b/c'}",
      'ANY /api {}',
      'ANY /api {}',
      '$default {}',
      'None',
    ]);
  });
  it('resolves a name through the Route 53 hosted zones: aliases, CNAMEs, wildcards and the longest zone', () => {
    const printed = python({}, [
      'from dataplane.hosted_zones import HostedZones',
      'calls = []',
      'ZONES = [{"Id": "/hostedzone/Z1", "Name": "example.com."}, {"Id": "/hostedzone/Z2", "Name": "internal.example.com."}]',
      'RECORDS = {',
      '    "Z1": [',
      '        {"Name": "api.example.com.", "Type": "A", "AliasTarget": {"DNSName": "d111.cloudfront.net."}},',
      '        {"Name": "www.example.com.", "Type": "CNAME", "ResourceRecords": [{"Value": "api.example.com"}]},',
      '        {"Name": "\\\\052.apps.example.com.", "Type": "A", "ResourceRecords": [{"Value": "10.1.2.3"}]},',
      '        {"Name": "static.example.com.", "Type": "A", "ResourceRecords": [{"Value": "192.0.2.10"}]},',
      '        {"Name": "example.com.", "Type": "NS", "ResourceRecords": [{"Value": "ns"}]},',
      '    ],',
      '    "Z2": [{"Name": "api.internal.example.com.", "Type": "A", "AliasTarget": {"DNSName": "dualstack.internal-alb-1.us-east-1.elb.amazonaws.com."}}],',
      '}',
      'class Paginator:',
      '    def __init__(self, operation):',
      '        self.operation = operation',
      '    def paginate(self, **arguments):',
      '        calls.append(self.operation)',
      '        if self.operation == "list_hosted_zones":',
      '            return [{"HostedZones": ZONES}]',
      '        return [{"ResourceRecordSets": RECORDS[arguments["HostedZoneId"]]}]',
      'class Client:',
      '    def __init__(self, service, **settings):',
      '        assert service == "route53" and settings["aws_access_key_id"] == "000000000000"',
      '    def get_paginator(self, operation):',
      '        return Paginator(operation)',
      'zones = HostedZones("http://localstack:4566", Client, ["000000000000"])',
      'served = lambda name: "10.89.3.24" if name in ("d111.cloudfront.net", "internal-alb-1.us-east-1.elb.amazonaws.com") else None',
      'for name in ["API.example.com.", "www.example.com", "x.apps.example.com", "static.example.com", "api.internal.example.com", "other.example.com", "a.b.apps.example.com", "elsewhere.org", "d111.cloudfront.net"]:',
      '    print(name, zones.address(name, served))',
      'print(calls.count("list_hosted_zones"), calls.count("list_resource_record_sets"))',
    ]).split('\n');

    assert.deepEqual(printed, [
      'API.example.com. 10.89.3.24',
      'www.example.com 10.89.3.24',
      'x.apps.example.com 10.1.2.3',
      'static.example.com 192.0.2.10',
      'api.internal.example.com 10.89.3.24',
      'other.example.com None',
      'a.b.apps.example.com 10.1.2.3',
      'elsewhere.org None',
      'd111.cloudfront.net 10.89.3.24',
      '1 2',
    ]);
  });

  it('serves a CloudFront distribution: behaviors, viewer protocol, S3 and custom origins, policies, error pages and the host proxy', () => {
    const printed = python({}, [
      'import http.client, http.server, json, socket, ssl, threading',
      'from dataplane.distributions import Distributions',
      'from dataplane.frontend import Frontend',
      'class Origin(http.server.BaseHTTPRequestHandler):',
      '    def handle_one(self):',
      '        body = json.dumps({"path": self.path, "method": self.command, "headers": {key.lower(): value for key, value in self.headers.items()}}).encode()',
      '        status = 404 if self.path.startswith("/api/gone") else 200',
      '        self.send_response(status)',
      '        self.send_header("Content-Length", str(len(body)))',
      '        self.send_header("X-Frame-Options", "SAMEORIGIN")',
      '        self.end_headers()',
      '        self.wfile.write(body)',
      '    do_GET = do_POST = handle_one',
      '    def log_message(self, *arguments):',
      '        pass',
      'origin_server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Origin)',
      'threading.Thread(target=origin_server.serve_forever, daemon=True).start()',
      'def free():',
      '    probe = socket.socket()',
      '    probe.bind(("127.0.0.1", 0))',
      '    port = probe.getsockname()[1]',
      '    probe.close()',
      '    return port',
      'edge_port, proxy_port = free(), free()',
      'class Item:',
      '    def __init__(self, **fields):',
      '        self.__dict__.update(fields)',
      'def behavior(target, policy, methods, path="", request_policy=None):',
      '    return Item(target_origin_id=target, viewer_protocol_policy=policy, allowed_methods=Item(items=methods), path_pattern=path, response_headers_policy_id="security", origin_request_policy_id=request_policy)',
      'web = Item(id="web", domain_name="web.s3.us-east-1.amazonaws.com", origin_path="", origin_access_control_id="oac", custom_origin_config=None, custom_headers={"Items": []})',
      'api = Item(id="api", domain_name="127.0.0.1", origin_path="", origin_access_control_id="", custom_headers={"Items": [{"HeaderName": "X-Origin-Verify", "HeaderValue": "s3cret"}]},',
      '    custom_origin_config=Item(origin_protocol_policy="http-only", http_port=origin_server.server_address[1], https_port=443))',
      'config = Item(Aliases={"Items": ["app.test"]}, Origins={"Items": [web, api]}, DefaultRootObject="index.html", Enabled=True,',
      '    DefaultCacheBehavior=behavior("web", "redirect-to-https", ["GET", "HEAD"]),',
      '    CacheBehaviors={"Items": [behavior("api", "https-only", ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"], "/api/*", "b689b0a8-53d0-40ab-baf2-68738e2966ac")]},',
      '    CustomErrorResponses={"Items": [{"ErrorCode": 403, "ResponsePagePath": "/index.html", "ResponseCode": 200}]})',
      'class Backend:',
      '    distributions = {"D1": Item(domain_name="d111.cloudfront.net", arn="arn:aws:cloudfront::000000000000:distribution/D1", distribution_config=config)}',
      'POLICIES = {',
      '    "response_headers": {"security": {"config": {',
      '        "SecurityHeadersConfig": {"StrictTransportSecurity": {"AccessControlMaxAgeSec": 63072000, "IncludeSubdomains": True, "Preload": True, "Override": True}, "FrameOptions": {"FrameOption": "DENY", "Override": True}, "ContentTypeOptions": {"Override": True}},',
      '        "CustomHeadersConfig": {"Items": [{"Header": "Permissions-Policy", "Value": "camera=()", "Override": True}]}}}},',
      '    "origin_request": {"b689b0a8-53d0-40ab-baf2-68738e2966ac": {"config": {"HeadersConfig": {"HeaderBehavior": "allExcept", "Headers": {"Items": ["host"]}}, "CookiesConfig": {"CookieBehavior": "all"}, "QueryStringsConfig": {"QueryStringBehavior": "all"}}}},',
      '}',
      'class S3:',
      '    OBJECTS = {"index.html": b"<html>home</html>", "app.js": b"js"}',
      '    def read(self, origin, key, account, method):',
      '        if key in self.OBJECTS:',
      '            return 200, [("Content-Type", "text/html")], self.OBJECTS[key]',
      '        return 403, [("Content-Type", "application/xml")], b""',
      'class Certificates:',
      '    def issue(self, name):',
      '        return ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)',
      '    context = issue',
      'frontend = Frontend([], Certificates(), "127.0.0.1", proxy_port)',
      'distributions = Distributions({"000000000000": {"aws": Backend()}}, S3(), frontend.open, lambda backend, kind: POLICIES[kind])',
      'distributions.PORTS = {edge_port}',
      'frontend.planes.append(distributions)',
      'frontend.own_address = "127.0.0.1"',
      'frontend.names = lambda name: "127.0.0.1" if name == "app.test" else None',
      'frontend.reconcile()',
      'print(frontend.resolve("D111.cloudfront.net"), frontend.resolve("app.test"), frontend.emulated("app.test"), frontend.emulated("example.org"))',
      'def call(method, path, host="app.test", body=None):',
      '    connection = http.client.HTTPConnection("127.0.0.1", edge_port, timeout=10)',
      '    connection.request(method, path, body=body, headers={"Host": host, "X-Forwarded-For": "203.0.113.9", "Cookie": "a=1"})',
      '    response = connection.getresponse()',
      '    answer = response.status, dict((key.lower(), value) for key, value in response.getheaders()), response.read().decode()',
      '    connection.close()',
      '    return answer',
      'secure = {"value": True}',
      'original_answer = distributions.answer',
      'distributions.answer = lambda connection, request, rest, source, port, _: original_answer(connection, request, rest, source, port, secure["value"])',
      'secure["value"] = False',
      'status, headers, _ = call("GET", "/?q=1")',
      'print(status, headers["location"], headers["x-cache"], "cloudfront.net (CloudFront)" in headers["via"])',
      'print(call("GET", "/api/users")[0])',
      'secure["value"] = True',
      'status, headers, body = call("GET", "/")',
      'print(status, body, headers["strict-transport-security"], headers["x-frame-options"], headers["x-content-type-options"], headers["permissions-policy"])',
      'print(call("GET", "/settings/profile")[::2], call("POST", "/")[0])',
      'status, headers, body = call("POST", "/api/users?x=1", body="hi")',
      'seen = json.loads(body)',
      'print(status, seen["path"], seen["method"], seen["headers"]["host"], seen["headers"]["x-origin-verify"], seen["headers"]["x-forwarded-for"], seen["headers"]["cookie"], "x-amz-cf-id" in seen["headers"])',
      'print(headers["x-frame-options"], headers["strict-transport-security"])',
      'status, headers, body = call("GET", "/api/gone")',
      'print(status, json.loads(body)["path"], headers["x-frame-options"])',
      'proxy = socket.create_connection(("127.0.0.1", proxy_port))',
      'proxy.sendall(b"CONNECT app.test:" + str(edge_port).encode() + b" HTTP/1.1\\r\\nHost: app.test\\r\\n\\r\\n")',
      'print(proxy.recv(100).decode().strip())',
      'proxy.sendall(b"GET /app.js HTTP/1.1\\r\\nHost: app.test\\r\\n\\r\\n")',
      'answer = b""',
      'while True:',
      '    chunk = proxy.recv(4096)',
      '    if not chunk:',
      '        break',
      '    answer += chunk',
      'print(answer.split(b"\\r\\n")[0].decode(), answer.endswith(b"js"))',
      'proxy = socket.create_connection(("127.0.0.1", proxy_port))',
      'proxy.sendall(b"GET http://127.0.0.1:" + str(origin_server.server_address[1]).encode() + b"/direct HTTP/1.1\\r\\nHost: 127.0.0.1\\r\\n\\r\\n")',
      'answer = b""',
      'while True:',
      '    chunk = proxy.recv(4096)',
      '    if not chunk:',
      '        break',
      '    answer += chunk',
      'print(json.loads(answer.split(b"\\r\\n\\r\\n", 1)[1])["path"])',
    ]).split('\n');

    assert.deepEqual(printed, [
      'True False True False',
      '301 https://app.test/?q=1 Miss from cloudfront True',
      '403',
      '200 <html>home</html> max-age=63072000; includeSubDomains; preload DENY nosniff camera=()',
      "(200, '<html>home</html>') 403",
      '200 /api/users?x=1 POST 127.0.0.1 s3cret 203.0.113.9, 127.0.0.1 a=1 True',
      'DENY max-age=63072000; includeSubDomains; preload',
      '404 /api/gone DENY',
      'HTTP/1.1 200 Connection Established',
      'HTTP/1.1 200 OK True',
      '/direct',
    ]);
  });
});
