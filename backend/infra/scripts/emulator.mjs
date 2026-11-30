import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';

/**
 * The container engine of the host, Docker or Podman, and what it can do. `CONTAINER_ENGINE` chooses it; otherwise
 * Docker when its CLI answers and Podman when it does not.
 */
export class ContainerEngine {
  static DOCKER = 'docker';
  static PODMAN = 'podman';
  static MEMORY_CONTROLLER = 'memory';
  static UNIX = 'unix://';
  static DOCKER_SOCKET = '/var/run/docker.sock';

  /**
   * @param {{ runner: import('./artifact-smoke.mjs').CommandRunner, env: NodeJS.ProcessEnv }} options How to run
   *   commands and the environment that may name the engine.
   */
  constructor(options) {
    this.runner = options.runner;
    this.env = options.env;
    this.chosen = undefined;
  }

  /**
   * The engine CLI.
   * @returns {string} `docker` or `podman`.
   * @throws Error when `CONTAINER_ENGINE` names another engine.
   */
  name() {
    if (this.chosen !== undefined) return this.chosen;
    const requested = this.env.CONTAINER_ENGINE;
    if (requested !== undefined && requested !== '') {
      if (
        ![ContainerEngine.DOCKER, ContainerEngine.PODMAN].includes(requested)
      ) {
        throw new Error(
          `CONTAINER_ENGINE must be docker or podman, not ${requested}`,
        );
      }
      this.chosen = requested;
      return this.chosen;
    }
    this.chosen = this.#answers(ContainerEngine.DOCKER, ['version'])
      ? ContainerEngine.DOCKER
      : ContainerEngine.PODMAN;
    return this.chosen;
  }

  /**
   * Whether the engine can enforce memory limits. Rootless Podman without the memory cgroup controller delegated to
   * the user cannot, and refuses to start a container that has one.
   * @returns {boolean} False only for a Podman host whose cgroups lack the memory controller.
   */
  limitsMemory() {
    if (this.name() !== ContainerEngine.PODMAN) return true;
    const result = this.runner.run(ContainerEngine.PODMAN, [
      'info',
      '--format',
      '{{.Host.CgroupControllers}}',
    ]);
    return (
      result.status === 0 &&
      result.stdout.includes(ContainerEngine.MEMORY_CONTROLLER)
    );
  }

  /**
   * The path of the engine API socket on this host, which LocalStack mounts to start Lambda containers: the one
   * `DOCKER_HOST` names, else the socket Podman reports, else the Docker default.
   * @returns {string} Absolute path of a Unix socket.
   * @throws Error when `DOCKER_HOST` names a remote engine, which a container cannot mount.
   */
  socket() {
    const host = this.env.DOCKER_HOST;
    if (host !== undefined && host !== '') {
      if (!host.startsWith(ContainerEngine.UNIX)) {
        throw new Error(
          `DOCKER_HOST=${host} is not a local socket; the full profile mounts the engine socket into LocalStack`,
        );
      }
      return host.slice(ContainerEngine.UNIX.length);
    }
    if (this.name() === ContainerEngine.PODMAN) {
      const result = this.runner.run(ContainerEngine.PODMAN, [
        'info',
        '--format',
        '{{.Host.RemoteSocket.Path}}',
      ]);
      const path = result.stdout.trim();
      if (result.status === 0 && path !== '') return path;
    }
    return ContainerEngine.DOCKER_SOCKET;
  }

  #answers(command, args) {
    try {
      return this.runner.run(command, args).status === 0;
    } catch {
      return false;
    }
  }
}

/**
 * Which emulator answers each AWS service (`backend/infra/emulator/endpoints.json`), and the endpoint settings that
 * follow from it: the provider override every Terraform stack gets against the emulator, and the AWS SDK variables
 * for the services and for tools on the host.
 */
export class EmulatorEndpoints {
  static FILE = 'backend/infra/emulator/endpoints.json';
  static HOST = '127.0.0.1';
  static CREDENTIAL = 'test';
  static SDK_SERVICE_NAMES = {
    cloudwatch: 'CLOUDWATCH',
    events: 'EVENTBRIDGE',
    kms: 'KMS',
    logs: 'CLOUDWATCH_LOGS',
    s3: 'S3',
    secretsmanager: 'SECRETS_MANAGER',
    ses: 'SES',
    sesv2: 'SESV2',
    sns: 'SNS',
    sqs: 'SQS',
    ssm: 'SSM',
    sts: 'STS',
    lambda: 'LAMBDA',
    elasticache: 'ELASTICACHE',
    rds: 'RDS',
    ecs: 'ECS',
  };

  /**
   * @param {string} root Repository root.
   */
  constructor(root) {
    const file = JSON.parse(
      readFileSync(join(root, EmulatorEndpoints.FILE), 'utf8'),
    );
    this.emulators = file.emulators;
    this.endpoints = file.endpoints;
  }

  /**
   * The emulator that answers a service.
   * @param {string} service Endpoint name of the Terraform AWS provider, such as `sqs`.
   * @returns {string} `localstack` or `moto`.
   * @throws Error when the service has no emulator.
   */
  emulatorOf(service) {
    const emulator = this.endpoints[service];
    if (emulator === undefined) {
      throw new Error(
        `${EmulatorEndpoints.FILE} has no emulator for ${service}`,
      );
    }
    return emulator;
  }

  /**
   * The URL of an emulator from the host, through the port it publishes.
   * @param {string} emulator `localstack` or `moto`.
   * @param {Record<string, string>} ports Published port by emulator.
   * @returns {string} The URL.
   */
  hostUrl(emulator, ports) {
    return `http://${EmulatorEndpoints.HOST}:${ports[emulator]}`;
  }

  /**
   * The URL of an emulator from a container on the emulator network.
   * @param {string} emulator `localstack` or `moto`.
   * @returns {string} The URL.
   */
  networkUrl(emulator) {
    const { service, port } = this.emulators[emulator];
    return `http://${service}:${port}`;
  }

  /**
   * The Terraform override file of a stack: every `aws` provider of the stack, the default one and each alias, with
   * test credentials, no AWS validation, no default tags (see the alarms in `drift.json`) and every endpoint at its
   * emulator; the S3 backend and the remote states it reads on LocalStack.
   * @param {object} stack `aliases`, the provider aliases the stack declares; `ports`, the published ports by
   *   emulator; `readsRemoteState`, whether it defines `remote_state_config`.
   * @returns {string} HCL text.
   */
  terraformOverride(stack) {
    const state = this.hostUrl(this.emulatorOf('s3'), stack.ports);
    const endpoints = Object.keys(this.endpoints)
      .sort()
      .map(
        (service) =>
          `    ${service} = "${this.hostUrl(this.endpoints[service], stack.ports)}"`,
      )
      .join('\n');
    const skips = [
      `access_key                  = "${EmulatorEndpoints.CREDENTIAL}"`,
      `secret_key                  = "${EmulatorEndpoints.CREDENTIAL}"`,
      'skip_credentials_validation = true',
      'skip_metadata_api_check     = true',
      'skip_requesting_account_id  = true',
      'skip_region_validation      = true',
    ];
    const provider = (alias) =>
      [
        'provider "aws" {',
        ...(alias === undefined ? [] : [`  alias = "${alias}"`]),
        ...skips.map((line) => `  ${line}`),
        '  s3_use_path_style           = true',
        '  max_retries                 = 5',
        '',
        '  default_tags {',
        '    tags = {}',
        '  }',
        '',
        '  endpoints {',
        endpoints,
        '  }',
        '}',
      ].join('\n');
    const backend = [
      'terraform {',
      '  backend "s3" {',
      `    endpoints                   = { s3 = "${state}" }`,
      ...skips.map((line) => `    ${line}`),
      '    use_path_style              = true',
      '    skip_s3_checksum            = true',
      '  }',
      '}',
    ].join('\n');
    const remoteState = [
      'locals {',
      '  remote_state_config = {',
      '    bucket                      = var.state_bucket',
      '    region                      = coalesce(var.state_region, var.region)',
      `    endpoints                   = { s3 = "${state}" }`,
      ...skips.map((line) => `    ${line}`),
      '    use_path_style              = true',
      '  }',
      '}',
    ].join('\n');
    return `${[
      '# Generated by backend/infra/scripts/emulator.mjs for the emulator only.',
      backend,
      provider(undefined),
      ...stack.aliases.map((alias) => provider(alias)),
      ...(stack.readsRemoteState ? [remoteState] : []),
    ].join('\n\n')}\n`;
  }

  /**
   * The AWS SDK variables that send every call to its emulator, with test credentials: one
   * `AWS_ENDPOINT_URL_<SERVICE>` per service, which the SDK reads by itself. No `AWS_ENDPOINT_URL`: the AWS adapter
   * would give that one endpoint to every client, and the services do not share one emulator.
   * @param {(emulator: string) => string} urlOf The URL of an emulator, from the host or from the network.
   * @returns {Record<string, string>} Variables by name.
   */
  sdkEnvironment(urlOf) {
    return {
      AWS_ACCESS_KEY_ID: EmulatorEndpoints.CREDENTIAL,
      AWS_SECRET_ACCESS_KEY: EmulatorEndpoints.CREDENTIAL,
      ...Object.fromEntries(
        Object.entries(EmulatorEndpoints.SDK_SERVICE_NAMES).map(
          ([service, name]) => [
            `AWS_ENDPOINT_URL_${name}`,
            urlOf(this.emulatorOf(service)),
          ],
        ),
      ),
    };
  }
}

/**
 * The emulator stack of `backend/infra/emulator`, under one compose project of its own, in one of two profiles. The
 * light profile, for tests and demos, runs LocalStack, Moto, one PostgreSQL and a standalone Valkey. The full profile
 * (`emulator.full.compose.yml` merged on top) mirrors the data plane of the Terraform: a PostgreSQL primary with a
 * streaming replica, a Valkey cluster, LocalStack running Lambda functions in containers of the host engine, and
 * OpenObserve. It starts, reports, stops and resets only that project, with Docker or Podman. The database and
 * OpenObserve passwords are generated once per state folder and kept there, with the profile last started.
 */
export class EmulatorStack {
  static COMPOSE = 'backend/infra/emulator/emulator.compose.yml';
  static FULL_COMPOSE = 'backend/infra/emulator/emulator.full.compose.yml';
  static SETTINGS = 'backend/infra/emulator/emulator.env';
  static PROJECT = 'nt-emulator';
  static LIGHT = 'light';
  static FULL = 'full';
  static PROFILES = [EmulatorStack.LIGHT, EmulatorStack.FULL];
  static PROFILE_FILE = 'profile';
  static PASSWORD_FILE = 'db-password';
  static OPENOBSERVE_PASSWORD_FILE = 'openobserve-password';
  static OPENOBSERVE_EMAIL = 'root@emulator.local';
  static DATABASE_USER = 'platform';
  static LAMBDA_CONTAINERS = 'nt-emulator-localstack-lambda';
  static MEMORY_VARIABLES = [
    'EMULATOR_LOCALSTACK_MEMORY',
    'EMULATOR_MOTO_MEMORY',
    'EMULATOR_POSTGRES_MEMORY',
    'EMULATOR_POSTGRES_REPLICA_MEMORY',
    'EMULATOR_VALKEY_MEMORY',
    'EMULATOR_VALKEY_CLUSTER_MEMORY',
    'EMULATOR_OPENOBSERVE_MEMORY',
  ];
  static UNLIMITED = '0';
  static LIGHT_PROBES = {
    localstack: [
      'localstack',
      ['curl', '-fs', 'http://localhost:4566/_localstack/health'],
    ],
    moto: [
      'moto',
      ['curl', '-fs', '-o', '/dev/null', 'http://localhost:5000/moto-api/'],
    ],
    postgres: ['postgres', ['pg_isready', '-h', '127.0.0.1', '-U', 'platform']],
    valkey: ['valkey', ['valkey-cli', 'ping']],
  };
  static FULL_PROBES = {
    'postgres-replica': [
      'postgres-replica',
      [
        'sh',
        '-c',
        'psql -U platform -d postgres -tAc "SELECT pg_is_in_recovery()" | grep -qx t',
      ],
    ],
    'valkey-cluster': [
      'valkey-cluster-1',
      ['sh', '-c', 'valkey-cli cluster info | grep -q "^cluster_state:ok"'],
    ],
    openobserve: [
      'localstack',
      ['curl', '-fs', '-o', '/dev/null', 'http://openobserve:5080/healthz'],
    ],
  };
  static PROBE_ATTEMPTS = 90;
  static PROBE_DELAY_MS = 2_000;

  /**
   * The state folder of the emulator on this host: `EMULATOR_STATE_DIR`, or `nt-emulator` under the user cache
   * folder. It is on disk, never under a memory-backed `/tmp`.
   * @param {NodeJS.ProcessEnv} env Environment.
   * @returns {string} Absolute path.
   */
  static stateDir(env) {
    return (
      env.EMULATOR_STATE_DIR ??
      join(env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'nt-emulator')
    );
  }

  /**
   * The profile a command runs with: the one asked for, else the one last started from this state folder, else light.
   * @param {string | undefined} requested `light`, `full` or nothing.
   * @param {string} stateDir State folder.
   * @returns {string} `light` or `full`.
   * @throws Error when the requested profile is unknown.
   */
  static profileFor(requested, stateDir) {
    if (requested !== undefined) {
      if (!EmulatorStack.PROFILES.includes(requested)) {
        throw new Error(`the profile must be light or full, not ${requested}`);
      }
      return requested;
    }
    const file = join(stateDir, EmulatorStack.PROFILE_FILE);
    return existsSync(file)
      ? readFileSync(file, 'utf8').trim()
      : EmulatorStack.LIGHT;
  }

  /**
   * @param {{ root: string, engine: ContainerEngine, runner: import('./artifact-smoke.mjs').CommandRunner,
   *   sleeper: import('./artifact-smoke.mjs').Sleeper, stateDir: string, log: (line: string) => void,
   *   env: NodeJS.ProcessEnv, profile?: string }} options The repository, the engine, how to run and wait, where
   *   the state is and the profile, light by default.
   */
  constructor(options) {
    this.root = options.root;
    this.engine = options.engine;
    this.runner = options.runner;
    this.sleeper = options.sleeper;
    this.stateDir = options.stateDir;
    this.log = options.log;
    this.env = options.env;
    this.profile = options.profile ?? EmulatorStack.LIGHT;
    this.overrides = {};
    this.settings = EmulatorStack.parse(
      readFileSync(join(this.root, EmulatorStack.SETTINGS), 'utf8'),
    );
  }

  /**
   * Reads `NAME=value` lines, skipping blank lines and `#` comments.
   * @param {string} text File text.
   * @returns {Record<string, string>} The values by name.
   */
  static parse(text) {
    return Object.fromEntries(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#'))
        .map((line) => {
          const equals = line.indexOf('=');
          return [line.slice(0, equals), line.slice(equals + 1)];
        }),
    );
  }

  /**
   * Whether this stack runs the full profile.
   * @returns {boolean} True for `full`.
   */
  isFull() {
    return this.profile === EmulatorStack.FULL;
  }

  /**
   * The ports the emulators publish on the host, by emulator.
   * @returns {Record<string, string>} `localstack`, `moto`, `postgres`, `valkey`, and in the full profile
   *   `postgres-replica` and `openobserve`.
   */
  ports() {
    return {
      localstack: this.settings.EMULATOR_LOCALSTACK_PORT,
      moto: this.settings.EMULATOR_MOTO_PORT,
      postgres: this.settings.EMULATOR_POSTGRES_PORT,
      valkey: this.settings.EMULATOR_VALKEY_PORT,
      ...(this.isFull()
        ? {
            'postgres-replica': this.settings.EMULATOR_POSTGRES_REPLICA_PORT,
            openobserve: this.settings.EMULATOR_OPENOBSERVE_PORT,
          }
        : {}),
    };
  }

  /**
   * The password of the emulator PostgreSQL, generated on first use and kept in the state folder.
   * @returns {string} The password.
   */
  databasePassword() {
    return this.#generated(EmulatorStack.PASSWORD_FILE);
  }

  /**
   * The root login of the emulator OpenObserve: a fixed email and a password generated on first use, unless the
   * simulated deploy replaced them with those of the deployed secret.
   * @returns {{ email: string, password: string }} The login.
   */
  openObserveLogin() {
    return {
      email:
        this.overrides.EMULATOR_OPENOBSERVE_EMAIL ??
        EmulatorStack.OPENOBSERVE_EMAIL,
      password:
        this.overrides.EMULATOR_OPENOBSERVE_PASSWORD ??
        this.#generated(EmulatorStack.OPENOBSERVE_PASSWORD_FILE),
    };
  }

  /** Starts the stack in its profile, records the profile and waits until every emulator answers. */
  up() {
    mkdirSync(this.stateDir, { recursive: true });
    writeFileSync(
      join(this.stateDir, EmulatorStack.PROFILE_FILE),
      this.profile,
    );
    this.compose(['up', '-d']);
    for (const [name, [service, probe]] of Object.entries(this.probes())) {
      this.until(name, () => this.probe(['exec', '-T', service, ...probe]));
    }
    this.log(`${EmulatorStack.PROJECT} is up with the ${this.profile} profile`);
  }

  /** Stops the stack, in either profile, and the Lambda containers LocalStack left, and keeps its volumes. */
  down() {
    this.#removeLambdaContainers();
    this.compose(['down'], true);
  }

  /** Stops the stack, in either profile, with the Lambda containers LocalStack left, and removes its volumes. */
  destroy() {
    this.#removeLambdaContainers();
    this.compose(['down', '-v'], true);
  }

  /** Stops the stack, removes its volumes and the state folder, and starts it again empty in its profile. */
  reset() {
    this.destroy();
    rmSync(this.stateDir, { recursive: true, force: true });
    this.up();
  }

  /**
   * Replaces one service of the stack with new settings and an empty volume, and waits until the stack answers.
   * @param {{ service: string, container: string, volume: string }} target The compose service, its container name
   *   and its named volume, removed before it starts again.
   * @param {Record<string, string>} overrides Compose variables that change.
   */
  recreate(target, overrides) {
    const { service, container, volume } = target;
    this.overrides = { ...this.overrides, ...overrides };
    this.compose(['stop', service]);
    for (const args of [
      ['rm', '-f', container],
      ['volume', 'rm', volume],
    ]) {
      this.runner.run(this.engine.name(), args, {
        cwd: this.root,
        env: this.composeEnvironment(),
      });
    }
    this.compose(['up', '-d', service]);
    for (const [name, [probed, probe]] of Object.entries(this.probes())) {
      this.until(name, () => this.probe(['exec', '-T', probed, ...probe]));
    }
  }

  /**
   * Whether every emulator of the profile answers, one line per emulator.
   * @returns {boolean} True when all answer.
   */
  status() {
    let ready = true;
    for (const [name, [service, probe]] of Object.entries(this.probes())) {
      const answers = this.probe(['exec', '-T', service, ...probe]);
      ready &&= answers;
      this.log(`${name}: ${answers ? 'ready' : 'not answering'}`);
    }
    return ready;
  }

  /**
   * The readiness probes of the profile: the container each runs in and its command.
   * @returns {Record<string, [string, string[]]>} Probes by emulator.
   */
  probes() {
    return this.isFull()
      ? { ...EmulatorStack.LIGHT_PROBES, ...EmulatorStack.FULL_PROBES }
      : EmulatorStack.LIGHT_PROBES;
  }

  /**
   * The environment compose reads: the caller's without its AWS variables, the settings file, the passwords, the
   * engine socket and, when the engine cannot limit memory, no limits.
   * @returns {NodeJS.ProcessEnv} The environment.
   */
  composeEnvironment() {
    const unlimited = this.engine.limitsMemory()
      ? {}
      : Object.fromEntries(
          EmulatorStack.MEMORY_VARIABLES.map((name) => [
            name,
            EmulatorStack.UNLIMITED,
          ]),
        );
    const openObserve = this.openObserveLogin();
    return {
      ...Object.fromEntries(
        Object.entries(this.env).filter(([name]) => !name.startsWith('AWS_')),
      ),
      ...this.settings,
      ...unlimited,
      EMULATOR_DB_PASSWORD: this.databasePassword(),
      EMULATOR_ENGINE_SOCKET: this.engine.socket(),
      EMULATOR_OPENOBSERVE_EMAIL: openObserve.email,
      EMULATOR_OPENOBSERVE_PASSWORD: openObserve.password,
    };
  }

  /**
   * The compose arguments for this project and the files of its profile, followed by a command.
   * @param {string[]} args Compose command and its arguments.
   * @param {boolean} [everyProfile] Whether to name the files of every profile, so a stop reaches every service.
   * @returns {string[]} Arguments of the engine CLI.
   */
  composeArgs(args, everyProfile = false) {
    const files =
      this.isFull() || everyProfile
        ? [EmulatorStack.COMPOSE, EmulatorStack.FULL_COMPOSE]
        : [EmulatorStack.COMPOSE];
    return [
      'compose',
      '-p',
      EmulatorStack.PROJECT,
      ...files.flatMap((file) => ['-f', join(this.root, file)]),
      ...args,
    ];
  }

  /**
   * Runs a compose command of this project and throws when it fails.
   * @param {string[]} args Compose command and its arguments.
   * @param {boolean} [everyProfile] Whether to name the files of every profile.
   * @returns {string} Its output.
   */
  compose(args, everyProfile = false) {
    const result = this.runner.run(
      this.engine.name(),
      this.composeArgs(args, everyProfile),
      { cwd: this.root, env: this.composeEnvironment() },
    );
    if (result.status !== 0) {
      throw new Error(
        `${this.engine.name()} compose ${args.join(' ').slice(0, 160)} failed\n${result.stdout}${result.stderr}`,
      );
    }
    return result.stdout;
  }

  /**
   * Runs a compose command of this project and reports whether it exited 0.
   * @param {string[]} args Compose command and its arguments.
   * @returns {boolean} Whether it passed.
   */
  probe(args) {
    return (
      this.runner.run(this.engine.name(), this.composeArgs(args), {
        cwd: this.root,
        env: this.composeEnvironment(),
      }).status === 0
    );
  }

  /**
   * Repeats a probe until it passes.
   * @param {string} what What is awaited, for the error.
   * @param {() => boolean} probe Returns true once ready.
   * @throws Error when it never passes.
   */
  until(what, probe) {
    for (
      let attempt = 0;
      attempt < EmulatorStack.PROBE_ATTEMPTS;
      attempt += 1
    ) {
      if (probe()) return;
      this.sleeper.sleep(EmulatorStack.PROBE_DELAY_MS);
    }
    throw new Error(
      `${what} did not answer after ${EmulatorStack.PROBE_ATTEMPTS} attempts`,
    );
  }

  #generated(name) {
    const file = join(this.stateDir, name);
    if (!existsSync(file)) {
      mkdirSync(this.stateDir, { recursive: true });
      writeFileSync(file, randomBytes(24).toString('base64url'), {
        mode: 0o600,
      });
    }
    return readFileSync(file, 'utf8').trim();
  }

  #removeLambdaContainers() {
    const listed = this.runner.run(
      this.engine.name(),
      ['ps', '-aq', '--filter', `name=${EmulatorStack.LAMBDA_CONTAINERS}`],
      { cwd: this.root, env: this.composeEnvironment() },
    );
    const ids = listed.stdout.split('\n').filter((id) => id.trim() !== '');
    if (listed.status === 0 && ids.length > 0) {
      this.runner.run(this.engine.name(), ['rm', '-f', ...ids], {
        cwd: this.root,
        env: this.composeEnvironment(),
      });
    }
  }
}

/**
 * A copy of `backend/infra/terraform` that applies against the emulator: each stack gets the provider override of
 * `EmulatorEndpoints`, and the overrides under `backend/infra/emulator/terraform` replace, by the same relative path,
 * what no emulator serves. The repository tree is never changed.
 */
export class EmulatorTerraform {
  static SOURCE = 'backend/infra/terraform';
  static OVERRIDES = 'backend/infra/emulator/terraform';
  static DRIFT = 'backend/infra/emulator/drift.json';
  static PROVIDER_OVERRIDE = 'emulator_provider_override.tf';
  static DRIFT_OVERRIDE = 'emulator_drift_override.tf';
  static SKIPPED = ['.terraform'];
  static OUTSIDE = ['.nvmrc'];
  static TESTS = 'tests';
  static BLOCK =
    /^resource\s+"([a-z0-9_]+)"\s+"([a-z0-9_-]+)"\s*\{\n([\s\S]*?)^\}/gm;
  static IGNORED = /ignore_changes\s*=\s*\[([^\]]*)\]/;
  static ALIAS = /provider\s+"aws"\s*\{\s*alias\s*=\s*"([^"]+)"/g;
  static REMOTE_STATE = /^\s*remote_state_config\s*=/m;

  /**
   * @param {{ root: string, endpoints: EmulatorEndpoints, ports: Record<string, string> }} options The repository,
   *   the endpoints and the published ports.
   */
  constructor(options) {
    this.root = options.root;
    this.endpoints = options.endpoints;
    this.ports = options.ports;
    this.drift = JSON.parse(
      readFileSync(join(this.root, EmulatorTerraform.DRIFT), 'utf8'),
    ).resources;
  }

  /**
   * Writes the tree into a work folder, replacing what was there, at the same path it has in the repository, with
   * the repository files it reads from outside itself.
   * @param {string} workRoot Folder that stands for the repository root; `<workRoot>/backend/infra/terraform` becomes
   *   the `TF_ROOT` of the pipeline scripts.
   * @returns {string[]} The stacks that got a provider override.
   */
  prepare(workRoot) {
    const target = join(workRoot, EmulatorTerraform.SOURCE);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(workRoot, { recursive: true });
    for (const file of EmulatorTerraform.OUTSIDE) {
      cpSync(join(this.root, file), join(workRoot, file));
    }
    cpSync(join(this.root, EmulatorTerraform.SOURCE), target, {
      recursive: true,
      filter: (path) =>
        !EmulatorTerraform.SKIPPED.some((name) => path.endsWith(`/${name}`)),
    });
    const overrides = join(this.root, EmulatorTerraform.OVERRIDES);
    for (const file of EmulatorTerraform.files(overrides)) {
      cpSync(file, join(target, relative(overrides, file)));
    }
    this.writeDriftOverrides(target);
    const stacks = readdirSync(join(target, 'stacks')).sort();
    for (const stack of stacks) {
      const folder = join(target, 'stacks', stack);
      const source = readdirSync(folder)
        .filter((name) => name.endsWith('.tf'))
        .map((name) => readFileSync(join(folder, name), 'utf8'))
        .join('\n');
      writeFileSync(
        join(folder, EmulatorTerraform.PROVIDER_OVERRIDE),
        this.endpoints.terraformOverride({
          aliases: [...source.matchAll(EmulatorTerraform.ALIAS)].map(
            ([, alias]) => alias,
          ),
          ports: this.ports,
          readsRemoteState: EmulatorTerraform.REMOTE_STATE.test(source),
        }),
      );
    }
    return stacks;
  }

  /**
   * The resource types the emulator cannot delete, which a destroy has to forget from the state instead.
   * @returns {string[]} Sorted types.
   */
  undeletableTypes() {
    return Object.keys(this.drift)
      .filter((type) => this.drift[type].destroy === false)
      .sort();
  }

  /**
   * Writes, in each folder of the tree that declares a resource of a type in `drift.json`, an override that sets the
   * values the type takes on the emulator and adds the attributes the emulator does not read back to the
   * `ignore_changes` of that resource, after those it declares.
   * @param {string} target Folder of the copy.
   * @returns {string[]} The override files written.
   */
  writeDriftOverrides(target) {
    const blocks = new Map();
    for (const file of EmulatorTerraform.files(target)) {
      if (
        !file.endsWith('.tf') ||
        file.endsWith('_override.tf') ||
        file.split('/').includes(EmulatorTerraform.TESTS)
      ) {
        continue;
      }
      for (const [, type, name, body] of readFileSync(file, 'utf8').matchAll(
        EmulatorTerraform.BLOCK,
      )) {
        const drift = this.drift[type];
        if (drift === undefined || drift.destroy === false) continue;
        const declared = (EmulatorTerraform.IGNORED.exec(body)?.[1] ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== '');
        const ignored = [...new Set([...declared, ...(drift.ignore ?? [])])];
        const folder = dirname(file);
        blocks.set(folder, [
          ...(blocks.get(folder) ?? []),
          [
            `resource "${type}" "${name}" {`,
            ...Object.entries(drift.values ?? {}).map(
              ([attribute, value]) => `  ${attribute} = ${value}`,
            ),
            ...((drift.ignore ?? []).length === 0
              ? []
              : [
                  '  lifecycle {',
                  `    ignore_changes = [${ignored.join(', ')}]`,
                  '  }',
                ]),
            '}',
          ].join('\n'),
        ]);
      }
    }
    return [...blocks].map(([folder, resources]) => {
      const file = join(folder, EmulatorTerraform.DRIFT_OVERRIDE);
      writeFileSync(
        file,
        `${['# Generated by backend/infra/scripts/emulator.mjs from backend/infra/emulator/drift.json, for the emulator only.', ...resources].join('\n\n')}\n`,
      );
      return file;
    });
  }

  /**
   * Every file under a folder.
   * @param {string} folder Folder.
   * @returns {string[]} Absolute paths, sorted.
   */
  static files(folder) {
    return readdirSync(folder, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort();
  }
}

/**
 * The coverage list of the simulated deploy (`backend/infra/emulator/coverage.json`): every resource type the
 * Terraform stacks and modules declare, as `emulated` (applied in an emulator that also serves it at run time),
 * `api` (applied and read back at API level only, with nothing running behind it) or `skipped` (not applied, with
 * the reason and the override under `backend/infra/emulator/terraform` that removes it, as `override`).
 */
export class EmulatorCoverage {
  static FILE = 'backend/infra/emulator/coverage.json';
  static CATEGORIES = ['emulated', 'api', 'skipped'];
  static SKIPPED = 'skipped';
  static RESOURCE = /^\s*resource\s+"([a-z0-9_]+)"\s+"([a-z0-9_-]+)"/gm;
  static FOLDERS = ['stacks', 'modules'];
  static TESTS = 'tests';

  /**
   * @param {string} root Repository root.
   */
  constructor(root) {
    this.root = root;
    this.entries = JSON.parse(
      readFileSync(join(root, EmulatorCoverage.FILE), 'utf8'),
    ).resources;
  }

  /**
   * The resource types the Terraform declares outside its tests.
   * @returns {string[]} Sorted, without repeats.
   */
  declaredTypes() {
    const source = join(this.root, EmulatorTerraform.SOURCE);
    const types = new Set();
    for (const folder of EmulatorCoverage.FOLDERS) {
      for (const file of EmulatorTerraform.files(join(source, folder))) {
        if (
          !file.endsWith('.tf') ||
          file.split('/').includes(EmulatorCoverage.TESTS)
        ) {
          continue;
        }
        for (const [, type] of readFileSync(file, 'utf8').matchAll(
          EmulatorCoverage.RESOURCE,
        )) {
          types.add(type);
        }
      }
    }
    return [...types].sort();
  }

  /**
   * What is wrong with the list: a declared type in no category, a listed type no stack declares, an unknown
   * category, an entry without a reason, and a skipped type whose override file does not exist.
   * @returns {string[]} One line per problem; empty when the list is complete.
   */
  problems() {
    const declared = this.declaredTypes();
    const overrides = join(this.root, EmulatorTerraform.OVERRIDES);
    return [
      ...declared
        .filter((type) => this.entries[type] === undefined)
        .map((type) => `${type} is in no category`),
      ...Object.keys(this.entries)
        .filter((type) => !declared.includes(type))
        .map((type) => `${type} is listed but no stack or module declares it`),
      ...Object.entries(this.entries).flatMap(([type, entry]) => [
        ...(EmulatorCoverage.CATEGORIES.includes(entry.coverage)
          ? []
          : [`${type} has the unknown category ${entry.coverage}`]),
        ...(typeof entry.reason === 'string' && entry.reason !== ''
          ? []
          : [`${type} has no reason`]),
        ...(entry.coverage === EmulatorCoverage.SKIPPED &&
        (typeof entry.override !== 'string' ||
          !existsSync(join(overrides, entry.override)))
          ? [`${type} is skipped without an emulator override that removes it`]
          : []),
      ]),
    ];
  }

  /**
   * The types of one category.
   * @param {string} category One of `CATEGORIES`.
   * @returns {string[]} Sorted types.
   */
  typesIn(category) {
    return Object.keys(this.entries)
      .filter((type) => this.entries[type].coverage === category)
      .sort();
  }
}
