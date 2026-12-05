import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Runs a command and returns its exit code and output, without throwing on a non-zero exit. With `inherit` the command
 * writes to this process's output and nothing is returned; with a `transcript` file as well, its error output goes to
 * that file and is copied to this process's error output once the command ends. Without `env` it gets the current
 * environment.
 */
export class CommandRunner {
  /**
   * Runs a command to its end.
   * @param {string} command Executable.
   * @param {string[]} args Arguments.
   * @param {object} [options] `cwd`, `env`, `inherit`, the flag that hands the output to this process, and
   *   `transcript`, a file that receives the error output of an inherited run, copied to this process once it ends.
   * @returns {{ status: number, stdout: string, stderr: string }} The result.
   */
  run(command, args, options = {}) {
    const transcript =
      options.inherit && options.transcript !== undefined
        ? openSync(options.transcript, 'w')
        : undefined;
    const stdio = options.inherit
      ? ['inherit', 'inherit', transcript ?? 'inherit']
      : 'pipe';
    let result;
    try {
      result = spawnSync(command, args, {
        cwd: options.cwd,
        env: options.env,
        stdio,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
    } finally {
      if (transcript !== undefined) closeSync(transcript);
    }
    if (transcript !== undefined)
      process.stderr.write(readFileSync(options.transcript, 'utf8'));
    if (result.error) throw result.error;
    return {
      status: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  }
}

/** Waits between readiness probes. */
export class Sleeper {
  /**
   * Blocks this process for a while.
   * @param {number} ms Milliseconds to wait.
   */
  sleep(ms) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  }
}

/**
 * The deployable backend services and the entry points each bundle must hold: every app with a `migrate` entry, with
 * one bundle per file of its `src/entrypoints/` (ADR 0051).
 */
export class ServiceArtifacts {
  static REQUIRED_ENTRIES = ['http', 'worker', 'lambda', 'migrate'];
  static ENTRYPOINTS = 'src/entrypoints';
  static NOT_AN_ENTRY = 'instrumentation.ts';

  /**
   * @param {string} root Repository root.
   */
  constructor(root) {
    this.root = root;
  }

  /**
   * The services, sorted by name.
   * @returns {string[]} App names.
   */
  services() {
    const apps = join(this.root, 'backend/apps');
    return readdirSync(apps)
      .filter((app) =>
        existsSync(join(apps, app, ServiceArtifacts.ENTRYPOINTS, 'migrate.ts')),
      )
      .sort();
  }

  /**
   * The bundles a service's build emits.
   * @param {string} service App name.
   * @returns {string[]} File names, such as `http.mjs`, `http.mjs` first.
   */
  entries(service) {
    const names = readdirSync(
      join(this.root, 'backend/apps', service, ServiceArtifacts.ENTRYPOINTS),
    )
      .filter(
        (file) =>
          file.endsWith('.ts') && file !== ServiceArtifacts.NOT_AN_ENTRY,
      )
      .map((file) => file.replace(/\.ts$/, ''));
    return ['http', ...names.filter((name) => name !== 'http').sort()].map(
      (entry) => `${entry}.mjs`,
    );
  }
}

/**
 * The environment a service image runs with in the smoke: the shared settings of
 * `backend/infra/local/artifact-smoke.env`, the service's databases and Valkey prefix, and secrets generated for
 * this run, so no credential is stored in the repository.
 */
export class SmokeEnvironment {
  static SETTINGS = 'backend/infra/local/artifact-smoke.env';
  static INSTANCE = 'main';
  static SHARD_DECLARATION = 'MIGRATE_SHARD_INSTANCES';
  static DATABASE_USER = 'platform';
  static SECRET_LENGTH = 32;
  static SECRETS = [
    'INTERNAL_API_SHARED_SECRET',
    'IDENTITY_EMAIL_PEPPER',
    'IDENTITY_TOKEN_PEPPER',
    'IDENTITY_API_KEY_PEPPER',
    'IDENTITY_DEVICE_ID_KEY',
    'IDENTITY_DATA_KEY',
    'NOTIFICATIONS_EMAIL_PEPPER',
  ];

  /**
   * @param {string} root Repository root.
   * @param {string} databaseHost Host name of the PostgreSQL container on the smoke network.
   * @param {string} valkeyHost Host name of the Valkey container on the smoke network.
   */
  constructor(root, databaseHost, valkeyHost) {
    this.settings = readFileSync(join(root, SmokeEnvironment.SETTINGS), 'utf8');
    this.databaseHost = databaseHost;
    this.valkeyHost = valkeyHost;
    this.databasePassword = SmokeEnvironment.secret();
    this.secrets = Object.fromEntries(
      SmokeEnvironment.SECRETS.map((name) => [name, SmokeEnvironment.secret()]),
    );
    this.signingKeys = SmokeEnvironment.signingKeys();
  }

  /**
   * The databases of a service: its catalog and two shards.
   * @param {string} service App name.
   * @returns {{ catalog: string, shards: string[] }} Database names.
   */
  static databases(service) {
    return {
      catalog: `${service}_catalog`,
      shards: [`${service}_shard_0`, `${service}_shard_1`],
    };
  }

  /**
   * The shard declaration the migrate task of a service receives: each shard on the smoke instance.
   * @param {string} service App name.
   * @returns {string} The JSON value of `SHARD_DECLARATION`.
   */
  static declaration(service) {
    return JSON.stringify(
      Object.fromEntries(
        SmokeEnvironment.databases(service).shards.map((shard) => [
          shard,
          SmokeEnvironment.INSTANCE,
        ]),
      ),
    );
  }

  /**
   * The variables of a service, in `--env-file` format.
   * @param {string} service App name.
   * @returns {string} One `NAME=value` per line.
   */
  forService(service) {
    const variables = {
      SERVICE_NAME: service,
      DB_USER: SmokeEnvironment.DATABASE_USER,
      DB_PASSWORD: this.databasePassword,
      DB_CATALOG_NAME: SmokeEnvironment.databases(service).catalog,
      DB_CATALOG_INSTANCE: SmokeEnvironment.INSTANCE,
      DB_INSTANCES: JSON.stringify({
        [SmokeEnvironment.INSTANCE]: {
          primary: { host: this.databaseHost, port: 5432 },
        },
      }),
      VALKEY_URL: `redis://${this.valkeyHost}:6379`,
      VALKEY_KEY_PREFIX: service,
      IDENTITY_SIGNING_KEYS: this.signingKeys,
      ...this.secrets,
    };
    const generated = Object.entries(variables).map(
      ([name, value]) => `${name}=${value}`,
    );
    return `${this.settings.trimEnd()}\n${generated.join('\n')}\n`;
  }

  /**
   * A random secret for this run.
   * @returns {string} Base64url text of `SECRET_LENGTH` random bytes.
   */
  static secret() {
    return randomBytes(SmokeEnvironment.SECRET_LENGTH).toString('base64url');
  }

  /**
   * One active ES256 signing key for identity, generated for this run.
   * @returns {string} JSON array with one private JWK.
   */
  static signingKeys() {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    return JSON.stringify([
      { ...privateKey.export({ format: 'jwk' }), kid: 'artifact-smoke' },
    ]);
  }
}

/**
 * Builds the ARM64 image and the Lambda package of every backend service and proves they start: inside each image
 * `node migrate.mjs all` exits 0, `node http.mjs` answers `HealthRoute.Ready` against the PostgreSQL and Valkey of
 * `backend/docker-compose.yml`, and the Lambda package holds every entry point and loads its handler in the Lambda
 * Node.js runtime image. Node loads the RDS CA bundle of the image and of the package from the path `service-base`
 * names in `NODE_EXTRA_CA_CERTS`. It starts its
 * own network and containers, named after `prefix`, and removes them, and the images it built, when it ends.
 */
export class ArtifactSmoke {
  static DOCKERFILE = 'backend/infra/scripts/service.Dockerfile';
  static COMPOSE = 'backend/docker-compose.yml';
  static READY_PATH = '/health/ready';
  static PORT = 3000;
  static LAMBDA_TARGET = 'lambda';
  static PLATFORM = 'linux/arm64';
  static LAMBDA_RUNTIME =
    'public.ecr.aws/lambda/nodejs:24@sha256:5f161369102f24d3b088ca52e8e83eeee55e701080ee91af858b4cb2f762b6ef';
  static PROBE_ATTEMPTS = 60;
  static PROBE_DELAY_MS = 2_000;
  static CA_BUNDLE = 'rds-ca-bundle.pem';
  static IMAGE_CA_BUNDLE = '/app/rds-ca-bundle.pem';
  static LAMBDA_CA_BUNDLE = '/var/task/rds-ca-bundle.pem';
  static CA_LOAD_FAILED = 'Ignoring extra certs';
  static ENVIRONMENT = 'DEPLOY_ENVIRONMENT';

  /**
   * @param {{ root: string, prefix: string, services: string[], artifacts: ServiceArtifacts,
   *   runner: CommandRunner, sleeper: Sleeper, log: (line: string) => void,
   *   environment?: SmokeEnvironment, workDir?: string }} options What to smoke and how.
   */
  constructor(options) {
    this.root = options.root;
    this.prefix = options.prefix;
    this.services = options.services;
    this.artifacts = options.artifacts;
    this.runner = options.runner;
    this.sleeper = options.sleeper;
    this.log = options.log;
    this.network = `${this.prefix}-net`;
    this.postgres = `${this.prefix}-postgres`;
    this.valkey = `${this.prefix}-valkey`;
    this.environment =
      options.environment ??
      new SmokeEnvironment(this.root, this.postgres, this.valkey);
    this.workDir =
      options.workDir ?? mkdtempSync(join(tmpdir(), 'artifact-smoke-'));
    this.containers = [];
    this.images = [];
  }

  /**
   * Runs the smoke over every service and cleans up whatever it started, even on failure.
   * @returns {number} 0 when every service passed, 1 otherwise.
   */
  run() {
    try {
      this.startDependencies();
      for (const service of this.services) this.smoke(service);
      this.log('Every service image started and every Lambda package loaded.');
      return 0;
    } catch (error) {
      this.log(`Artifact smoke failed: ${error.message}`);
      return 1;
    } finally {
      this.cleanUp();
    }
  }

  /** Starts PostgreSQL and Valkey from the images of the compose file, on a network of their own. */
  startDependencies() {
    const images = this.composeImages();
    this.docker(['network', 'create', this.network]);
    this.startContainer(this.postgres, [
      '-e',
      `POSTGRES_USER=${SmokeEnvironment.DATABASE_USER}`,
      '-e',
      `POSTGRES_PASSWORD=${this.environment.databasePassword}`,
      images.postgres,
    ]);
    this.startContainer(this.valkey, [images.valkey]);
    this.until(`PostgreSQL ${this.postgres}`, () =>
      this.probe([
        'exec',
        this.postgres,
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        SmokeEnvironment.DATABASE_USER,
      ]),
    );
    this.until(`Valkey ${this.valkey}`, () =>
      this.probe(['exec', this.valkey, 'valkey-cli', 'ping']),
    );
  }

  /**
   * Builds, migrates and starts one service, and checks its Lambda package.
   * @param {string} service App name.
   */
  smoke(service) {
    this.log(`== ${service}`);
    const image = `${this.prefix}/${service}:smoke`;
    this.docker(this.buildArgs(service, ['-t', image]));
    this.images.push(image);
    const envFile = join(this.workDir, `${service}.env`);
    writeFileSync(envFile, this.environment.forService(service), {
      mode: 0o600,
    });
    this.createDatabases(service);
    this.migrate(service, image, envFile);
    this.checkReady(service, image, envFile);
    this.checkRefusesWithoutEnvironment(service, image, envFile);
    this.checkCaBundle(service, image);
    this.checkLambdaPackage(service, envFile);
  }

  /**
   * Starts the image with the environment of the service minus `DEPLOY_ENVIRONMENT`, and requires that it exits
   * non-zero naming the variable: a built artifact never falls back to `local` and its safeguards (ADR 0044).
   * @param {string} service App name.
   * @param {string} image Image reference.
   * @param {string} envFile Environment file of the service.
   * @throws Error when the service starts or exits for another reason.
   */
  checkRefusesWithoutEnvironment(service, image, envFile) {
    const unnamed = join(this.workDir, `${service}-no-environment.env`);
    writeFileSync(
      unnamed,
      readFileSync(envFile, 'utf8')
        .split('\n')
        .filter((line) => !line.startsWith(`${ArtifactSmoke.ENVIRONMENT}=`))
        .join('\n'),
      { mode: 0o600 },
    );
    const container = `${this.prefix}-${service}-no-environment`;
    this.startContainer(container, ['--env-file', unnamed, image]);
    const state = (field) =>
      this.runner
        .run('docker', [
          'inspect',
          '--format',
          `{{.State.${field}}}`,
          container,
        ])
        .stdout.trim();
    this.until(
      `${service} without ${ArtifactSmoke.ENVIRONMENT} to exit`,
      () => state('Status') === 'exited',
    );
    const logs = this.runner.run('docker', ['logs', container]);
    const output = `${logs.stdout}${logs.stderr}`;
    if (
      state('ExitCode') === '0' ||
      !output.includes(ArtifactSmoke.ENVIRONMENT)
    ) {
      throw new Error(
        `${service}: the image did not refuse to start without ${ArtifactSmoke.ENVIRONMENT}\n${output}`,
      );
    }
    this.log(
      `${service}: http.mjs refused to start without ${ArtifactSmoke.ENVIRONMENT}`,
    );
    this.remove(container);
  }

  /**
   * Starts Node in the image with `NODE_EXTRA_CA_CERTS` at the RDS CA bundle, as `service-base` sets it, and requires
   * that Node loads it.
   * @param {string} service App name.
   * @param {string} image Image reference.
   */
  checkCaBundle(service, image) {
    const result = this.runner.run('docker', [
      'run',
      '--rm',
      '-e',
      `NODE_EXTRA_CA_CERTS=${ArtifactSmoke.IMAGE_CA_BUNDLE}`,
      '--entrypoint',
      'node',
      image,
      '-e',
      'process.exit(0)',
    ]);
    ArtifactSmoke.expectCaLoaded(
      `${service}: the image`,
      ArtifactSmoke.IMAGE_CA_BUNDLE,
      result,
    );
    this.log(`${service}: the image loads ${ArtifactSmoke.IMAGE_CA_BUNDLE}`);
  }

  /**
   * Requires that a Node process exited 0 and loaded its extra CA certificates.
   * @param {string} what What ran, for the error.
   * @param {string} path The `NODE_EXTRA_CA_CERTS` it ran with.
   * @param {import('node:child_process').SpawnSyncReturns<string>} result The process result.
   * @throws Error when it failed or Node ignored the certificates.
   */
  static expectCaLoaded(what, path, result) {
    if (
      result.status !== 0 ||
      result.stderr.includes(ArtifactSmoke.CA_LOAD_FAILED)
    ) {
      throw new Error(
        `${what} does not load the RDS CA bundle at ${path}\n${result.stderr}`,
      );
    }
  }

  /**
   * The arguments of `docker build` for a service, for the platform the deploy publishes.
   * @param {string} service App name.
   * @param {string[]} extra Tag or target and output.
   * @returns {string[]} Arguments.
   */
  buildArgs(service, extra) {
    return [
      'build',
      '-f',
      ArtifactSmoke.DOCKERFILE,
      '--platform',
      ArtifactSmoke.PLATFORM,
      '--build-arg',
      `SERVICE=${service}`,
      ...extra,
      '.',
    ];
  }

  /**
   * Creates the catalog and shard databases of a service, each with the extensions provisioning creates.
   * @param {string} service App name.
   */
  createDatabases(service) {
    const { catalog, shards } = SmokeEnvironment.databases(service);
    for (const database of [catalog, ...shards]) {
      this.psql('postgres', `CREATE DATABASE "${database}"`);
      this.psql(database, 'CREATE EXTENSION IF NOT EXISTS vector');
    }
  }

  /**
   * Runs `node migrate.mjs all` inside the image with the shard declaration of the migrate task, and requires exit
   * code 0: it migrates the catalog, registers the shards and migrates them.
   * @param {string} service App name.
   * @param {string} image Image reference.
   * @param {string} envFile Environment file of the service.
   */
  migrate(service, image, envFile) {
    const result = this.runner.run('docker', [
      'run',
      '--rm',
      '--network',
      this.network,
      '--env-file',
      envFile,
      '-e',
      `${SmokeEnvironment.SHARD_DECLARATION}=${SmokeEnvironment.declaration(service)}`,
      image,
      'node',
      'migrate.mjs',
      'all',
    ]);
    if (result.status !== 0) {
      throw new Error(
        `${service}: node migrate.mjs all exited ${result.status}\n${result.stderr}`,
      );
    }
    this.log(`${service}: migrate.mjs all exited 0`);
  }

  /**
   * Starts the image with its default command and waits until `HealthRoute.Ready` answers 200.
   * @param {string} service App name.
   * @param {string} image Image reference.
   * @param {string} envFile Environment file of the service.
   */
  checkReady(service, image, envFile) {
    const container = `${this.prefix}-${service}`;
    this.startContainer(container, ['--env-file', envFile, image]);
    const url = `http://127.0.0.1:${ArtifactSmoke.PORT}${ArtifactSmoke.READY_PATH}`;
    try {
      this.until(`${service} ${ArtifactSmoke.READY_PATH}`, () =>
        this.probe([
          'exec',
          container,
          'node',
          '-e',
          `fetch('${url}').then((r) => process.exit(r.status === 200 ? 0 : 1), () => process.exit(1))`,
        ]),
      );
    } catch (error) {
      const logs = this.runner.run('docker', [
        'logs',
        '--tail',
        '50',
        container,
      ]);
      throw new Error(`${error.message}\n${logs.stdout}${logs.stderr}`);
    }
    this.log(`${service}: http.mjs answered ${ArtifactSmoke.READY_PATH}`);
    this.remove(container);
  }

  /**
   * Exports the Lambda package of a service, checks that it holds every entry point, `node_modules` and the RDS CA
   * bundle, and loads its handler in the Lambda Node.js runtime image with `NODE_EXTRA_CA_CERTS` at that bundle, so a
   * native addon built for the musl Node of the service image or a bundle Node cannot load fails here as it would in
   * Lambda. The exported package is removed once checked.
   * @param {string} service App name.
   * @param {string} envFile Environment file of the service.
   */
  checkLambdaPackage(service, envFile) {
    const dir = join(this.workDir, `${service}-lambda`);
    mkdirSync(dir, { recursive: true });
    try {
      this.docker(
        this.buildArgs(service, [
          '--target',
          ArtifactSmoke.LAMBDA_TARGET,
          '--output',
          `type=local,dest=${dir}`,
        ]),
      );
      const missing = [
        ...this.artifacts.entries(service),
        'node_modules',
        ArtifactSmoke.CA_BUNDLE,
      ].filter((entry) => !existsSync(join(dir, entry)));
      if (missing.length > 0) {
        throw new Error(
          `${service}: the Lambda package lacks ${missing.join(', ')}`,
        );
      }
      const result = this.runner.run('docker', [
        'run',
        '--rm',
        '--env-file',
        envFile,
        '-e',
        `NODE_EXTRA_CA_CERTS=${ArtifactSmoke.LAMBDA_CA_BUNDLE}`,
        '--platform',
        ArtifactSmoke.PLATFORM,
        '-v',
        `${dir}:/var/task:ro`,
        '-w',
        '/var/task',
        '--entrypoint',
        'node',
        ArtifactSmoke.LAMBDA_RUNTIME,
        '-e',
        "import('./lambda.mjs').then((m) => process.exit(typeof m.handler === 'function' ? 0 : 1))",
      ]);
      if (result.status !== 0) {
        throw new Error(
          `${service}: the Lambda handler did not load\n${result.stderr}`,
        );
      }
      ArtifactSmoke.expectCaLoaded(
        `${service}: the Lambda package`,
        ArtifactSmoke.LAMBDA_CA_BUNDLE,
        result,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    this.log(`${service}: the Lambda package loads lambda.handler`);
  }

  /**
   * The PostgreSQL and Valkey images the compose file pins.
   * @returns {{ postgres: string, valkey: string }} Image references.
   */
  composeImages() {
    const compose = readFileSync(
      join(this.root, ArtifactSmoke.COMPOSE),
      'utf8',
    );
    const imageOf = (name) => {
      const image = new RegExp(
        `\\n {2}${name}:\\n(?: {4}#.*\\n)* {4}image: (\\S+)`,
      ).exec(compose)?.[1];
      if (image === undefined) {
        throw new Error(`${ArtifactSmoke.COMPOSE} has no ${name} image`);
      }
      return image;
    };
    return { postgres: imageOf('postgres'), valkey: imageOf('valkey') };
  }

  /**
   * Starts a detached container on the smoke network and remembers it for the clean-up.
   * @param {string} name Container name.
   * @param {string[]} args Options, image and command.
   */
  startContainer(name, args) {
    this.docker([
      'run',
      '-d',
      '--name',
      name,
      '--network',
      this.network,
      ...args,
    ]);
    this.containers.push(name);
  }

  /**
   * Runs SQL as the superuser in one database of the smoke PostgreSQL.
   * @param {string} database Database name.
   * @param {string} sql Statement.
   */
  psql(database, sql) {
    this.docker([
      'exec',
      this.postgres,
      'psql',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      SmokeEnvironment.DATABASE_USER,
      '-d',
      database,
      '-qc',
      sql,
    ]);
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
      attempt < ArtifactSmoke.PROBE_ATTEMPTS;
      attempt += 1
    ) {
      if (probe()) return;
      this.sleeper.sleep(ArtifactSmoke.PROBE_DELAY_MS);
    }
    throw new Error(
      `${what} was not ready after ${ArtifactSmoke.PROBE_ATTEMPTS} attempts`,
    );
  }

  /**
   * Runs a docker command and reports whether it exited 0.
   * @param {string[]} args Docker arguments.
   * @returns {boolean} Whether it passed.
   */
  probe(args) {
    return this.runner.run('docker', args).status === 0;
  }

  /**
   * Runs a docker command from the repository root and throws when it fails.
   * @param {string[]} args Docker arguments.
   * @returns {string} Its output.
   */
  docker(args) {
    const result = this.runner.run('docker', args, { cwd: this.root });
    if (result.status !== 0) {
      throw new Error(
        `docker ${args.slice(0, 2).join(' ')} failed\n${result.stderr}`,
      );
    }
    return result.stdout;
  }

  /**
   * Removes one container it started.
   * @param {string} name Container name.
   */
  remove(name) {
    this.runner.run('docker', ['rm', '-f', name]);
    this.containers = this.containers.filter((container) => container !== name);
  }

  /** Removes, by name, the containers, the network and the images it created, and its work folder. */
  cleanUp() {
    for (const container of [...this.containers].reverse())
      this.remove(container);
    this.runner.run('docker', ['network', 'rm', this.network]);
    for (const image of this.images) this.runner.run('docker', ['rmi', image]);
    rmSync(this.workDir, { recursive: true, force: true });
  }
}
