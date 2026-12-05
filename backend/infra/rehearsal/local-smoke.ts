import { join } from 'node:path';
import { ArtifactSmoke, SmokeEnvironment } from './artifact-smoke.ts';
import type { CommandRunner } from '../scripts/command-runner.ts';
import type { Sleeper } from './artifact-smoke.ts';

/**
 * Runs the deploy smoke suite against the local smoke stack of `backend/infra/local/smoke.compose.yml`: it builds the
 * image of each service, starts PostgreSQL, Valkey, LocalStack and Mailpit, migrates each service, starts its API and
 * worker behind the gateway, and then twice runs the seed of each service that has one and the suite, which signs up
 * a new account and reads its emails from Mailpit. The second round proves the seeds are idempotent and that a run
 * does not depend on the one before. It removes its compose project, volumes included, and the images it built, even
 * on failure.
 */
export class LocalSmoke {
  root: string;
  project: string;
  services: string[];
  runner: CommandRunner;
  sleeper: Sleeper;
  log: (line: string) => void;
  seeds: string[];
  images: string[];
  env: NodeJS.ProcessEnv;

  static COMPOSE = 'backend/infra/local/smoke.compose.yml';
  static SUITE_CONFIG = 'backend/e2e/deploy-smoke/jest.smoke.config.cjs';
  static JEST = 'node_modules/.bin/jest';
  static SEED_PROFILE = 'seed';
  static SEED_ENTRY = 'seed.mjs';
  static ROUNDS = 2;
  static HOST = '127.0.0.1';
  static DEFAULT_GATEWAY_PORT = '18480';
  static DEFAULT_MAILPIT_PORT = '18425';
  static MAILBOX = 'mailpit';
  static EMAIL_DOMAIN = 'smoke.local.test';
  static MAILPIT_READY = 'http://localhost:8025/readyz';
  static READY_URL = 'http://127.0.0.1:3000/health/ready';
  static LOCALSTACK_READY = 'http://localhost:4566/_localstack/init/ready';
  static PROBE_ATTEMPTS = 90;
  static PROBE_DELAY_MS = 2_000;
  static LOG_LINES = '60';
  static SECRETS = {
    SMOKE_INTERNAL_API_SHARED_SECRET: 'INTERNAL_API_SHARED_SECRET',
    SMOKE_IDENTITY_EMAIL_PEPPER: 'IDENTITY_EMAIL_PEPPER',
    SMOKE_IDENTITY_TOKEN_PEPPER: 'IDENTITY_TOKEN_PEPPER',
    SMOKE_IDENTITY_API_KEY_PEPPER: 'IDENTITY_API_KEY_PEPPER',
    SMOKE_IDENTITY_DEVICE_ID_KEY: 'IDENTITY_DEVICE_ID_KEY',
    SMOKE_IDENTITY_DATA_KEY: 'IDENTITY_DATA_KEY',
    SMOKE_NOTIFICATIONS_EMAIL_PEPPER: 'NOTIFICATIONS_EMAIL_PEPPER',
  };

  /**
   * @param options What to run and how: `seeds` are the services
   *   with a seed entry, and `SMOKE_GATEWAY_PORT` and `SMOKE_MAILPIT_PORT` in `env` move the published ports.
   */
  constructor(options: {
    root: string;
    project: string;
    services: string[];
    seeds: string[];
    runner: CommandRunner;
    sleeper: Sleeper;
    log: (line: string) => void;
    env?: NodeJS.ProcessEnv;
  }) {
    this.root = options.root;
    this.project = options.project;
    this.services = options.services;
    this.seeds = options.seeds;
    this.runner = options.runner;
    this.sleeper = options.sleeper;
    this.log = options.log;
    this.images = [];
    const env = options.env ?? process.env;
    this.env = {
      ...env,
      SMOKE_GATEWAY_PORT:
        env.SMOKE_GATEWAY_PORT ?? LocalSmoke.DEFAULT_GATEWAY_PORT,
      SMOKE_MAILPIT_PORT:
        env.SMOKE_MAILPIT_PORT ?? LocalSmoke.DEFAULT_MAILPIT_PORT,
      SMOKE_IMAGE_PREFIX: this.project,
      SMOKE_DB_PASSWORD: SmokeEnvironment.secret(),
      SMOKE_IDENTITY_SIGNING_KEYS: SmokeEnvironment.signingKeys(),
      ...Object.fromEntries(
        Object.keys(LocalSmoke.SECRETS).map((name) => [
          name,
          SmokeEnvironment.secret(),
        ]),
      ),
    };
  }

  /**
   * Runs the whole local smoke and cleans up whatever it started.
   * @returns 0 when both rounds passed, 1 otherwise.
   */
  run(): number {
    try {
      for (const service of this.services) this.buildImage(service);
      this.startDependencies();
      for (const service of this.services) this.migrate(service);
      this.startServices();
      for (let round = 1; round <= LocalSmoke.ROUNDS; round += 1) {
        this.log(`== round ${round}: seeds and deploy-smoke`);
        this.seed();
        this.runSuite();
      }
      this.log('The deploy smoke suite passed twice against the local stack.');
      return 0;
    } catch (error) {
      this.log(`Local smoke failed: ${(error as Error).message}`);
      return 1;
    } finally {
      this.cleanUp();
    }
  }

  /**
   * Builds the image of a service with the tag the compose file expects.
   * @param service App name.
   */
  buildImage(service: string) {
    const image = `${this.project}/${service}:smoke`;
    this.log(`== build ${image}`);
    this.docker([
      'build',
      '-f',
      ArtifactSmoke.DOCKERFILE,
      '--platform',
      ArtifactSmoke.PLATFORM,
      '--build-arg',
      `SERVICE=${service}`,
      '-t',
      image,
      '.',
    ]);
    this.images.push(image);
  }

  /** Starts PostgreSQL, Valkey, LocalStack and Mailpit and waits until they accept work. */
  startDependencies() {
    this.compose(['up', '-d', 'postgres', 'valkey', 'localstack', 'mailpit']);
    this.until('PostgreSQL', () =>
      this.probe([
        'exec',
        '-T',
        'postgres',
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        SmokeEnvironment.DATABASE_USER,
      ]),
    );
    this.until('Valkey', () =>
      this.probe(['exec', '-T', 'valkey', 'valkey-cli', 'ping']),
    );
    this.until('the LocalStack topology', () => {
      const result = this.runner.run(
        'docker',
        this.composeArgs([
          'exec',
          '-T',
          'localstack',
          'curl',
          '-fs',
          LocalSmoke.LOCALSTACK_READY,
        ]),
        { cwd: this.root, env: this.env },
      );
      return result.status === 0 && /"completed":\s*true/.test(result.stdout);
    });
    this.until('Mailpit', () =>
      this.probe([
        'exec',
        '-T',
        'mailpit',
        'wget',
        '-q',
        '-O',
        '/dev/null',
        LocalSmoke.MAILPIT_READY,
      ]),
    );
  }

  /**
   * Migrates the catalog of a service, registers its shards in the catalog directory and migrates them, in one run of
   * its migrate entry.
   * @param service App name.
   */
  migrate(service: string) {
    this.runMigrate(service);
    this.log(`${service}: catalog and shards migrated`);
  }

  /** Starts every API, worker and the gateway, and waits until each API answers `HealthRoute.Ready`. */
  startServices() {
    this.compose([
      'up',
      '-d',
      ...this.services.flatMap((service) => [service, `${service}-worker`]),
      'gateway',
    ]);
    for (const service of this.services) {
      this.until(
        `${service} /health/ready`,
        () =>
          this.probe([
            'exec',
            '-T',
            service,
            'node',
            '-e',
            `fetch('${LocalSmoke.READY_URL}').then((r) => process.exit(r.status === 200 ? 0 : 1), () => process.exit(1))`,
          ]),
        service,
      );
    }
  }

  /** Runs the seed of each service that has one, as the deploy does after the last service. */
  seed() {
    for (const service of this.seeds) {
      this.compose([
        '--profile',
        LocalSmoke.SEED_PROFILE,
        'run',
        '--rm',
        '--no-deps',
        `${service}-seed`,
      ]);
    }
  }

  /**
   * The settings of the deploy-smoke suite: the gateway URL, Mailpit as its mailbox and the domain it signs up with.
   * @returns The variables.
   */
  suiteEnv(): Record<string, string> {
    return {
      SMOKE_BASE_URL: `http://${LocalSmoke.HOST}:${this.env.SMOKE_GATEWAY_PORT}`,
      SMOKE_MAILBOX: LocalSmoke.MAILBOX,
      SMOKE_MAILPIT_URL: `http://${LocalSmoke.HOST}:${this.env.SMOKE_MAILPIT_PORT}`,
      SMOKE_EMAIL_DOMAIN: LocalSmoke.EMAIL_DOMAIN,
    };
  }

  /** Runs the deploy-smoke suite against the gateway, writing its report to this output. */
  runSuite() {
    const result = this.runner.run(
      join(this.root, LocalSmoke.JEST),
      ['--config', LocalSmoke.SUITE_CONFIG, '--runInBand'],
      {
        cwd: this.root,
        env: { ...this.env, ...this.suiteEnv() },
        inherit: true,
      },
    );
    if (result.status !== 0) {
      throw new Error(`the deploy-smoke suite exited ${result.status}`);
    }
  }

  /**
   * Runs `node migrate.mjs all` in a one-off container of the service.
   * @param service App name.
   */
  runMigrate(service: string) {
    this.compose([
      'run',
      '--rm',
      '--no-deps',
      '-e',
      `${SmokeEnvironment.SHARD_DECLARATION}=${SmokeEnvironment.declaration(service)}`,
      service,
      'node',
      'migrate.mjs',
      'all',
    ]);
  }

  /**
   * The compose arguments for this project and file, followed by a command.
   * @param args Compose command and its arguments.
   * @returns Arguments of `docker`.
   */
  composeArgs(args: string[]): string[] {
    return [
      'compose',
      '-p',
      this.project,
      '-f',
      join(this.root, LocalSmoke.COMPOSE),
      ...args,
    ];
  }

  /**
   * Runs a compose command and throws when it fails.
   * @param args Compose command and its arguments.
   * @returns Its output.
   */
  compose(args: string[]): string {
    return this.docker(this.composeArgs(args));
  }

  /**
   * Runs a docker command from the repository root with the generated secrets and throws when it fails.
   * @param args Docker arguments.
   * @returns Its output.
   */
  docker(args: string[]): string {
    const result = this.runner.run('docker', args, {
      cwd: this.root,
      env: this.env,
    });
    if (result.status !== 0) {
      throw new Error(
        `docker ${args.join(' ').slice(0, 160)} failed\n${result.stdout}${result.stderr}`,
      );
    }
    return result.stdout;
  }

  /**
   * Runs a compose command and reports whether it exited 0.
   * @param args Compose command and its arguments.
   * @returns Whether it passed.
   */
  probe(args: string[]): boolean {
    return (
      this.runner.run('docker', this.composeArgs(args), {
        cwd: this.root,
        env: this.env,
      }).status === 0
    );
  }

  /**
   * Repeats a probe until it passes.
   * @param what What is awaited, for the error.
   * @param probe Returns true once ready.
   * @param service Service whose last log lines the error carries.
   * @throws Error when it never passes.
   */
  until(what: string, probe: () => boolean, service?: string): void {
    for (let attempt = 0; attempt < LocalSmoke.PROBE_ATTEMPTS; attempt += 1) {
      if (probe()) return;
      this.sleeper.sleep(LocalSmoke.PROBE_DELAY_MS);
    }
    const logs =
      service === undefined
        ? undefined
        : this.runner.run(
            'docker',
            this.composeArgs(['logs', '--tail', LocalSmoke.LOG_LINES, service]),
            { cwd: this.root, env: this.env },
          );
    throw new Error(
      `${what} was not ready after ${LocalSmoke.PROBE_ATTEMPTS} attempts${logs === undefined ? '' : `\n${logs.stdout}${logs.stderr}`}`,
    );
  }

  /** Removes the compose project with its volumes, and the images it built, by name. */
  cleanUp() {
    this.runner.run(
      'docker',
      this.composeArgs([
        '--profile',
        LocalSmoke.SEED_PROFILE,
        'down',
        '-v',
        '--remove-orphans',
      ]),
      { cwd: this.root, env: this.env },
    );
    for (const image of this.images) {
      this.runner.run('docker', ['rmi', image], { cwd: this.root });
    }
  }
}
