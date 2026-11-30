import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { ArtifactSmoke, SmokeEnvironment } from './artifact-smoke.mjs';
import { EmulatorEndpoints, EmulatorStack } from './emulator.mjs';
import { SmokeAccountGenerator } from './smoke-account.mjs';

/**
 * How each service runs on the emulator: the service-base outputs of the `dev` environment, with the settings of
 * `backend/infra/emulator/runtime.json` that point the data plane, the AWS SDK and the internal calls at the emulator
 * network instead of the AWS endpoints the outputs name. A secret is read from the emulator that holds it, as ECS
 * reads `valueFrom`.
 */
export class EmulatorRuntimeEnvironment {
  static FILE = 'backend/infra/emulator/runtime.json';
  static SECRET_ARN =
    /^(arn:[^:]+:secretsmanager:[^:]+:[^:]+:secret:[^:]+)(?::([^:]*):([^:]*):([^:]*))?$/;

  /**
   * @param {{ root: string, endpoints: EmulatorEndpoints, databasePassword: string, internalSecret: string,
   *   services: string[] }} options The repository, the endpoints, the emulator database password, the HMAC secret
   *   of the internal calls and the services of the deploy.
   */
  constructor(options) {
    this.endpoints = options.endpoints;
    this.databasePassword = options.databasePassword;
    this.internalSecret = options.internalSecret;
    this.services = options.services;
    this.settings = JSON.parse(
      readFileSync(join(options.root, EmulatorRuntimeEnvironment.FILE), 'utf8'),
    );
  }

  /**
   * The secret id and JSON key of an ECS `valueFrom`.
   * @param {string} valueFrom A Secrets Manager ARN, optionally followed by `:<json key>:<stage>:<version>`.
   * @returns {{ secretId: string, key: string | undefined }} The parts.
   * @throws Error when it is not a Secrets Manager ARN.
   */
  static secretReference(valueFrom) {
    const match = EmulatorRuntimeEnvironment.SECRET_ARN.exec(valueFrom);
    if (match === null) {
      throw new Error(`${valueFrom} is not a Secrets Manager reference`);
    }
    return { secretId: match[1], key: match[2] === '' ? undefined : match[2] };
  }

  /**
   * The value of a secret reference, from the secret string the emulator returned.
   * @param {string} secretString The `SecretString` of the secret.
   * @param {string | undefined} key The JSON key of the reference, if any.
   * @returns {string} The value.
   */
  static secretValue(secretString, key) {
    if (key === undefined) return secretString;
    const value = JSON.parse(secretString)[key];
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  /**
   * The variables of one service process on the emulator network.
   * @param {string} service App name.
   * @param {Record<string, string>} environment Plain variables from the service-base outputs.
   * @param {Record<string, string>} secrets Resolved secret variables from the service-base outputs.
   * @returns {Record<string, string>} Every variable, with the emulator settings last.
   */
  forService(service, environment, secrets) {
    const values = {
      ...environment,
      ...secrets,
      ...this.endpoints.sdkEnvironment((emulator) =>
        this.endpoints.networkUrl(emulator),
      ),
      ...this.settings.environment,
      DB_PASSWORD: this.databasePassword,
      INTERNAL_API_SHARED_SECRET: this.internalSecret,
      INTERNAL_API_BASE_URLS: JSON.stringify(
        Object.fromEntries(
          this.services.map((name) => [
            name,
            `http://${name}:${ArtifactSmoke.PORT}`,
          ]),
        ),
      ),
      VALKEY_KEY_PREFIX: environment.VALKEY_KEY_PREFIX ?? service,
    };
    for (const name of this.settings.removed) delete values[name];
    delete values.AWS_ENDPOINT_URL;
    return values;
  }

  /**
   * The variables in `--env-file` format.
   * @param {Record<string, string>} values Variables by name.
   * @returns {string} One `NAME=value` per line.
   */
  static envFile(values) {
    return `${Object.entries(values)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, value]) => `${name}=${String(value).replace(/\n/g, '\\n')}`)
      .join('\n')}\n`;
  }
}

/**
 * The simulated deploy of the `dev` environment on the emulator stack, in the order of ADR 0043: every Terraform
 * stack applied with the pipeline's own `deploy-aws.sh` against the emulator, a second plan that must change nothing,
 * then the five service images on the emulator data plane, configured from their service-base outputs, with the
 * signing-keys, migrate and seed one-off containers and the deploy-smoke suite. Then a rollback rehearsal (a newer
 * image, then the previous digest again) and a restore drill (dump and restore every service database), each
 * followed by the suite, and the destroy of every stack. It never reaches AWS: the AWS variables point at the
 * emulator, and no profile or shared credentials file is read. It removes its containers, the images it built and,
 * unless kept, the emulator project with its volumes, even on failure.
 */
export class SimulatedDeploy {
  static ENVIRONMENT = 'dev';
  static RELEASE = 'release';
  static NEXT = 'next';
  static LABEL = 'nt-emulator.deploy';
  static PREFIX = 'nt-emulator';
  static GATEWAY_IMAGE = 'nt-emulator/gateway:release';
  static GATEWAY_DOCKERFILE = 'backend/infra/emulator/gateway.Dockerfile';
  static GATEWAY_CONTEXT = 'backend/infra/local';
  static DEPLOY_AWS = 'backend/infra/scripts/deploy-aws.sh';
  static PLAN_CHANGES = 'backend/infra/scripts/plan-changes-cli.mjs';
  static SUITE_CONFIG = 'backend/e2e/deploy-smoke/jest.smoke.config.cjs';
  static JEST = 'node_modules/.bin/jest';
  static SHARED_STACKS = [
    'global',
    'network',
    'platform',
    'data',
    'messaging',
    'edge',
  ];
  static READY_URL = 'http://127.0.0.1:3000/health/ready';
  static PROBE_ATTEMPTS = 90;
  static PROBE_DELAY_MS = 2_000;
  static LOG_LINES = '60';
  static NO_CHANGES = '0';

  /**
   * @param {{ root: string, stack: EmulatorStack, terraform: import('./emulator.mjs').EmulatorTerraform,
   *   endpoints: EmulatorEndpoints, runner: import('./artifact-smoke.mjs').CommandRunner,
   *   sleeper: import('./artifact-smoke.mjs').Sleeper, log: (line: string) => void, env: NodeJS.ProcessEnv,
   *   workDir: string, build: boolean, keep: boolean, gatewayPort: string }} options What to run, where and how.
   */
  constructor(options) {
    this.root = options.root;
    this.stack = options.stack;
    this.terraform = options.terraform;
    this.endpoints = options.endpoints;
    this.runner = options.runner;
    this.sleeper = options.sleeper;
    this.log = options.log;
    this.workDir = options.workDir;
    this.build = options.build;
    this.keep = options.keep;
    this.gatewayPort = options.gatewayPort;
    this.tfRoot = join(this.workDir, 'terraform');
    this.planDir = join(this.workDir, 'plans');
    this.envDir = join(this.workDir, 'env');
    this.services = readdirSync(
      join(
        this.root,
        'backend/infra/terraform/environments',
        SimulatedDeploy.ENVIRONMENT,
        'services',
      ),
    ).sort();
    this.built = [];
    this.applied = [];
    this.internalSecret = SmokeEnvironment.secret();
    this.env = SimulatedDeploy.emulatorOnly(
      options.env,
      this.stack.ports(),
      this.endpoints,
    );
  }

  /**
   * The environment of every command: the caller's, without any AWS profile, session or credentials file, with test
   * credentials and the SDK endpoints of the host, so nothing it runs can reach an AWS account.
   * @param {NodeJS.ProcessEnv} env The caller's environment.
   * @param {Record<string, string>} ports Published emulator ports.
   * @param {EmulatorEndpoints} endpoints The endpoints.
   * @returns {NodeJS.ProcessEnv} The environment.
   */
  static emulatorOnly(env, ports, endpoints) {
    const kept = Object.fromEntries(
      Object.entries(env).filter(([name]) => !name.startsWith('AWS_')),
    );
    return {
      ...kept,
      ...endpoints.sdkEnvironment((emulator) =>
        endpoints.hostUrl(emulator, ports),
      ),
      AWS_REGION: 'us-east-1',
      AWS_CONFIG_FILE: '/dev/null',
      AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
      AWS_EC2_METADATA_DISABLED: 'true',
      ENV: SimulatedDeploy.ENVIRONMENT,
      AUTO_APPROVE: '1',
      TF_IN_AUTOMATION: '1',
    };
  }

  /**
   * Runs the whole simulated deploy and cleans up whatever it started.
   * @returns {number} 0 when every step passed, 1 otherwise.
   */
  run() {
    try {
      this.stack.up();
      this.terraform.prepare(this.tfRoot);
      this.env = { ...this.env, TF_ROOT: this.tfRoot, PLAN_DIR: this.planDir };
      this.createStateBucket();
      this.buildImages();
      this.createDatabases();
      this.applyAll(SimulatedDeploy.RELEASE);
      this.startServices(SimulatedDeploy.RELEASE);
      this.seed(SimulatedDeploy.RELEASE);
      this.expectNoChanges();
      this.runSuite('first deploy');
      this.rollBack();
      this.restoreDrill();
      this.destroyAll();
      this.log(
        'The simulated deploy passed: apply, no-op plan, smoke, rollback, restore drill and destroy.',
      );
      return 0;
    } catch (error) {
      this.log(`Simulated deploy failed: ${error.message}`);
      return 1;
    } finally {
      this.cleanUp();
    }
  }

  /** Creates the state bucket that the backend files of the environment name, on the emulator. */
  createStateBucket() {
    const bucket = this.backendValue('global/backend.tfvars', 'bucket');
    this.exec('localstack', ['awslocal', 's3', 'mb', `s3://${bucket}`]);
  }

  /** Builds each service image and the gateway image, unless they were loaded already, and a newer image of each. */
  buildImages() {
    if (this.build) {
      for (const service of this.services) {
        this.engine([
          'build',
          '-f',
          ArtifactSmoke.DOCKERFILE,
          '--build-arg',
          `SERVICE=${service}`,
          '-t',
          this.image(service, SimulatedDeploy.RELEASE),
          '.',
        ]);
        this.built.push(this.image(service, SimulatedDeploy.RELEASE));
      }
    }
    this.engine([
      'build',
      '-f',
      SimulatedDeploy.GATEWAY_DOCKERFILE,
      '-t',
      SimulatedDeploy.GATEWAY_IMAGE,
      SimulatedDeploy.GATEWAY_CONTEXT,
    ]);
    this.built.push(SimulatedDeploy.GATEWAY_IMAGE);
    for (const service of this.services) {
      const context = join(this.workDir, 'next', service);
      mkdirSync(context, { recursive: true });
      writeFileSync(
        join(context, 'Dockerfile'),
        `FROM ${this.image(service, SimulatedDeploy.RELEASE)}\nLABEL ${SimulatedDeploy.LABEL}=${SimulatedDeploy.NEXT}\n`,
      );
      this.engine([
        'build',
        '-t',
        this.image(service, SimulatedDeploy.NEXT),
        context,
      ]);
      this.built.push(this.image(service, SimulatedDeploy.NEXT));
    }
  }

  /**
   * Plans and applies every stack in the pipeline order, each service with the image of a release, by digest: its
   * service-base, then its signing-keys task while the key container is empty, its migrate task, and its service.
   * @param {string} release `release` or `next`.
   */
  applyAll(release) {
    for (const stack of SimulatedDeploy.SHARED_STACKS)
      this.planAndApply([stack], stack);
    for (const service of this.services) {
      this.planAndApply(['service-base', service], `services/${service}/base`);
      this.runTasks(service, release);
      this.applyService(service, release);
    }
  }

  /**
   * Runs the one-off tasks of a service before its service stack: signing keys when its service-base defines the
   * task and the key container holds none, then the migrations: once for the catalog, then again once its shards are in the catalog directory.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   */
  runTasks(service, release) {
    const outputs = this.outputs('service-base', `services/${service}/base`);
    const signingKeys = outputs.signing_keys_task?.value;
    if (
      signingKeys &&
      this.secretIsEmpty(
        signingKeys.environment?.IDENTITY_SIGNING_KEYS_SECRET_ARN,
      )
    ) {
      this.oneOff(service, release, signingKeys, ['node', 'signing-keys.mjs']);
    }
    this.oneOff(service, release, outputs.migrate_task?.value, [
      'node',
      'migrate.mjs',
      'all',
    ]);
    this.registerShards(service);
    this.oneOff(service, release, outputs.migrate_task?.value, [
      'node',
      'migrate.mjs',
      'all',
    ]);
  }

  /**
   * Whether a secret has no value yet.
   * @param {string | undefined} secretId Secret ARN.
   * @returns {boolean} True when it has no value or no id is given.
   */
  secretIsEmpty(secretId) {
    return secretId === undefined || this.secret(secretId) === undefined;
  }

  /**
   * Plans and applies the service stack of one service with the image of a release.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   */
  applyService(service, release) {
    this.planAndApply(['service', service], `services/${service}`, {
      TF_VAR_image: this.imageReference(service, release),
      TF_VAR_lambda_package: JSON.stringify({
        filename: this.lambdaPackage(service),
      }),
    });
  }

  /** Plans every stack again and fails when a plan changes anything. */
  expectNoChanges() {
    const labels = [
      ...SimulatedDeploy.SHARED_STACKS.map((stack) => [[stack], stack]),
      ...this.services.flatMap((service) => [
        [['service-base', service], `services-${service}-base`],
        [['service', service], `services-${service}`],
      ]),
    ];
    for (const [args, label] of labels) {
      const service = args[0] === 'service' ? args[1] : undefined;
      this.deployAws(
        ['plan', ...args],
        service === undefined
          ? {}
          : this.serviceVariables(service, SimulatedDeploy.RELEASE),
      );
      const changes = this.capture('node', [
        SimulatedDeploy.PLAN_CHANGES,
        'count',
        join(this.planDir, `${label}.changes.json`),
      ]).trim();
      if (changes !== SimulatedDeploy.NO_CHANGES) {
        throw new Error(
          `the second plan of ${label} changes ${changes} addresses`,
        );
      }
      rmSync(join(this.planDir, `${label}.tfplan`), { force: true });
    }
    this.log('The second plan of every stack changes nothing.');
  }

  /**
   * The service stack variables of a release.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   * @returns {Record<string, string>} The variables.
   */
  serviceVariables(service, release) {
    return {
      TF_VAR_image: this.imageReference(service, release),
      TF_VAR_lambda_package: JSON.stringify({
        filename: this.lambdaPackage(service),
      }),
    };
  }

  /**
   * Plans and applies one stack through `deploy-aws.sh`, from its saved plan.
   * @param {string[]} args Stack, and service for a service stack.
   * @param {string} values Values folder under environments/dev.
   * @param {Record<string, string>} [variables] Extra variables of the stack.
   */
  planAndApply(args, values, variables = {}) {
    this.deployAws(['plan', ...args], variables);
    this.deployAws(['apply', ...args], variables);
    if (!this.applied.some((applied) => applied.join(' ') === args.join(' '))) {
      this.applied.push(args);
    }
    this.log(`applied ${values}`);
  }

  /** Destroys every applied stack in the reverse order. */
  destroyAll() {
    for (const args of [...this.applied].reverse()) {
      const service = args[0] === 'service' ? args[1] : undefined;
      this.deployAws(
        ['destroy', ...args],
        service === undefined
          ? {}
          : this.serviceVariables(service, SimulatedDeploy.RELEASE),
      );
    }
    this.applied = [];
    this.log('Every stack was destroyed.');
  }

  /** Creates the catalog and shard databases of every service on the emulator PostgreSQL, with their extensions. */
  createDatabases() {
    for (const service of this.services) {
      const { catalog, shards } = SmokeEnvironment.databases(service);
      for (const database of [catalog, ...shards]) {
        this.psql('postgres', `CREATE DATABASE ${database}`, true);
        this.psql(database, 'CREATE EXTENSION IF NOT EXISTS vector');
      }
    }
  }

  /**
   * Records the shards of a service in its catalog directory, as the data stack bootstrap does.
   * @param {string} service App name.
   */
  registerShards(service) {
    const { catalog, shards } = SmokeEnvironment.databases(service);
    const rows = shards
      .map((shard) => `('${shard}', '${SmokeEnvironment.INSTANCE}', now())`)
      .join(', ');
    this.psql(
      catalog,
      `INSERT INTO shard_instances (logical_shard, instance, updated_at) VALUES ${rows} ON CONFLICT DO NOTHING`,
    );
  }

  /**
   * Writes an env file for one process of a service: the plain variables and the secrets it references, resolved on
   * the emulator, with the emulator settings on top.
   * @param {string} name File name without its extension.
   * @param {string} service App name.
   * @param {Record<string, string> | undefined} environment Plain variables.
   * @param {Record<string, string> | undefined} secretRefs Variable name to `valueFrom`.
   * @returns {string} Path of the file.
   */
  writeEnvironment(name, service, environment, secretRefs) {
    const secrets = Object.fromEntries(
      Object.entries(secretRefs ?? {}).flatMap(([variable, valueFrom]) => {
        const value = this.secret(valueFrom);
        return value === undefined ? [] : [[variable, value]];
      }),
    );
    mkdirSync(this.envDir, { recursive: true, mode: 0o700 });
    const file = join(this.envDir, `${name}.env`);
    writeFileSync(
      file,
      EmulatorRuntimeEnvironment.envFile(
        this.runtime().forService(service, environment ?? {}, secrets),
      ),
      { mode: 0o600 },
    );
    return file;
  }

  /**
   * Writes the env file of the long-running processes of a service from its service-base outputs.
   * @param {string} service App name.
   * @returns {string} Path of the file.
   */
  writeServiceEnvironment(service) {
    const outputs = this.outputs('service-base', `services/${service}/base`);
    return this.writeEnvironment(
      service,
      service,
      outputs.fargate_environment?.value,
      outputs.fargate_secrets?.value,
    );
  }

  /**
   * The runtime settings of this deploy.
   * @returns {EmulatorRuntimeEnvironment} The settings.
   */
  runtime() {
    this.runtimeEnvironment ??= new EmulatorRuntimeEnvironment({
      root: this.root,
      endpoints: this.endpoints,
      databasePassword: this.stack.databasePassword(),
      internalSecret: this.internalSecret,
      services: this.services,
    });
    return this.runtimeEnvironment;
  }

  /**
   * Reads one secret reference from the emulator that holds Secrets Manager; a secret without a value yet reads as
   * nothing.
   * @param {string} valueFrom The ECS `valueFrom`.
   * @returns {string | undefined} The value.
   */
  secret(valueFrom) {
    const { secretId, key } =
      EmulatorRuntimeEnvironment.secretReference(valueFrom);
    const result = this.runner.run(
      this.stack.engine.name(),
      this.stack.composeArgs([
        'exec',
        '-T',
        this.endpoints.emulators[this.endpoints.emulatorOf('secretsmanager')]
          .service,
        'awslocal',
        'secretsmanager',
        'get-secret-value',
        '--secret-id',
        secretId,
        '--query',
        'SecretString',
        '--output',
        'text',
      ]),
      { cwd: this.root, env: this.stack.composeEnvironment() },
    );
    if (result.status !== 0 || result.stdout.trim() === '') return undefined;
    return EmulatorRuntimeEnvironment.secretValue(result.stdout.trim(), key);
  }

  /**
   * Runs one one-off container of a service with its env file and the task's command, and requires exit code 0.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   * @param {object | undefined} task The service-base task output.
   * @param {string[]} command The command.
   */
  oneOff(service, release, task, command) {
    if (task === undefined || task === null) {
      throw new Error(
        `${service} has no one-off task output for ${command.join(' ')}`,
      );
    }
    this.log(`== ${service}: ${command.join(' ')}`);
    const file = this.writeEnvironment(
      `${service}-one-off`,
      service,
      task.environment,
      task.secrets,
    );
    this.engine([
      'run',
      '--rm',
      '--network',
      EmulatorStack.PROJECT,
      '--label',
      `${SimulatedDeploy.LABEL}=one-off`,
      '--env-file',
      file,
      this.image(service, release),
      ...command,
    ]);
  }

  /**
   * Starts the API and the worker of every service and the gateway, and waits until each API is ready.
   * @param {string} release `release` or `next`.
   */
  startServices(release) {
    for (const service of this.services) {
      this.writeServiceEnvironment(service);
      this.startContainer(service, service, release, []);
      this.startContainer(`${service}-worker`, service, release, [
        'node',
        'worker.mjs',
      ]);
    }
    this.engine([
      'run',
      '-d',
      '--name',
      `${SimulatedDeploy.PREFIX}-gateway`,
      '--network',
      EmulatorStack.PROJECT,
      '--label',
      `${SimulatedDeploy.LABEL}=runtime`,
      '-p',
      `${EmulatorEndpoints.HOST}:${this.gatewayPort}:8080`,
      SimulatedDeploy.GATEWAY_IMAGE,
    ]);
    for (const service of this.services) {
      this.until(
        `${service} /health/ready`,
        `${SimulatedDeploy.PREFIX}-${service}`,
        () =>
          this.probe([
            'exec',
            `${SimulatedDeploy.PREFIX}-${service}`,
            'node',
            '-e',
            `fetch('${SimulatedDeploy.READY_URL}').then((r) => process.exit(r.status === 200 ? 0 : 1), () => process.exit(1))`,
          ]),
      );
    }
  }

  /**
   * Starts one long-running container on the emulator network under the name its peers call.
   * @param {string} name Container name without the prefix, and its network alias.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   * @param {string[]} command Command, or none for the image default.
   */
  startContainer(name, service, release, command) {
    this.engine([
      'run',
      '-d',
      '--name',
      `${SimulatedDeploy.PREFIX}-${name}`,
      '--network',
      EmulatorStack.PROJECT,
      '--network-alias',
      name,
      '--label',
      `${SimulatedDeploy.LABEL}=runtime`,
      '--env-file',
      join(this.envDir, `${service}.env`),
      this.image(service, release),
      ...command,
    ]);
  }

  /** Stops and removes every API, worker and the gateway this deploy started. */
  stopServices() {
    const names = [
      ...this.services.flatMap((service) => [service, `${service}-worker`]),
      'gateway',
    ].map((name) => `${SimulatedDeploy.PREFIX}-${name}`);
    this.runner.run(this.stack.engine.name(), ['rm', '-f', ...names], {
      cwd: this.root,
      env: this.env,
    });
  }

  /**
   * Writes fresh values to the smoke account secret and runs the seed of the service that has one.
   * @param {string} release `release` or `next`.
   */
  seed(release) {
    for (const service of this.services) {
      const outputs = this.outputs('service-base', `services/${service}/base`);
      const secret = outputs.smoke_account_secret_arn?.value;
      if (secret) {
        this.account = JSON.stringify(new SmokeAccountGenerator().generate());
        this.exec('localstack', [
          'awslocal',
          'secretsmanager',
          'put-secret-value',
          '--secret-id',
          secret,
          '--secret-string',
          this.account,
        ]);
      }
    }
    for (const service of this.services) {
      const outputs = this.outputs('service-base', `services/${service}/base`);
      if (outputs.seed_task?.value) {
        this.oneOff(service, release, outputs.seed_task.value, [
          'node',
          'seed.mjs',
        ]);
      }
    }
  }

  /**
   * Runs the deploy-smoke suite against the gateway with the smoke account.
   * @param {string} round What the round proves, for the log.
   */
  runSuite(round) {
    this.log(`== deploy-smoke after the ${round}`);
    if (this.account === undefined) {
      throw new Error(
        'no smoke account was written: no service-base has smoke_account_secret_arn',
      );
    }
    const result = this.runner.run(
      join(this.root, SimulatedDeploy.JEST),
      ['--config', SimulatedDeploy.SUITE_CONFIG, '--runInBand'],
      {
        cwd: this.root,
        env: {
          ...this.env,
          SMOKE_BASE_URL: `http://${EmulatorEndpoints.HOST}:${this.gatewayPort}`,
          SMOKE_ACCOUNT: this.account,
        },
        inherit: true,
      },
    );
    if (result.status !== 0) {
      throw new Error(
        `the deploy-smoke suite exited ${result.status} after the ${round}`,
      );
    }
  }

  /**
   * Deploys a newer image of every service, then rolls the service stacks and the running containers back to the
   * previous digest, and runs the suite on it.
   */
  rollBack() {
    for (const release of [SimulatedDeploy.NEXT, SimulatedDeploy.RELEASE]) {
      for (const service of this.services) this.applyService(service, release);
      this.stopServices();
      this.startServices(release);
    }
    this.runSuite('rollback to the previous digest');
  }

  /**
   * Dumps every service database, drops it, restores it from the dump with the services stopped, and runs the suite
   * on the restored data.
   */
  restoreDrill() {
    const databases = this.services.flatMap((service) => {
      const { catalog, shards } = SmokeEnvironment.databases(service);
      return [catalog, ...shards];
    });
    for (const database of databases) {
      this.exec('postgres', [
        'pg_dump',
        '-U',
        EmulatorStack.DATABASE_USER,
        '--format=custom',
        `--file=/tmp/${database}.dump`,
        database,
      ]);
    }
    this.stopServices();
    for (const database of databases) {
      this.psql('postgres', `DROP DATABASE ${database} WITH (FORCE)`);
      this.psql('postgres', `CREATE DATABASE ${database}`);
      this.exec('postgres', [
        'pg_restore',
        '-U',
        EmulatorStack.DATABASE_USER,
        '--exit-on-error',
        `--dbname=${database}`,
        `/tmp/${database}.dump`,
      ]);
      this.exec('postgres', ['rm', `/tmp/${database}.dump`]);
    }
    this.startServices(SimulatedDeploy.RELEASE);
    this.runSuite('restore drill');
  }

  /** Removes the containers and images of this deploy, then the emulator project with its volumes unless kept. */
  cleanUp() {
    this.stopServices();
    if (this.applied.length > 0 && this.keep) {
      this.log(
        `Kept the applied stacks and ${EmulatorStack.PROJECT}: run the reset of emulator-cli.mjs to remove them.`,
      );
    }
    for (const image of this.built) {
      this.runner.run(this.stack.engine.name(), ['rmi', image], {
        cwd: this.root,
        env: this.env,
      });
    }
    if (!this.keep) {
      this.runner.run(
        this.stack.engine.name(),
        this.stack.composeArgs(['down', '-v']),
        { cwd: this.root, env: this.stack.composeEnvironment() },
      );
    }
    rmSync(this.envDir, { recursive: true, force: true });
  }

  /**
   * The local name of the image of a service in a release.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   * @returns {string} The image tag.
   */
  image(service, release) {
    return `${SimulatedDeploy.PREFIX}/${service}:${release}`;
  }

  /**
   * The image of a release pinned by digest, under the ECR repository name of the service, as the pipeline passes it.
   * @param {string} service App name.
   * @param {string} release `release` or `next`.
   * @returns {string} `<repository>@sha256:<id>`.
   */
  imageReference(service, release) {
    const id = this.capture(this.stack.engine.name(), [
      'image',
      'inspect',
      '--format',
      '{{.Id}}',
      this.image(service, release),
    ]).trim();
    const digest = id.startsWith('sha256:') ? id : `sha256:${id}`;
    return `000000000000.dkr.ecr.us-east-1.amazonaws.com/${SimulatedDeploy.PREFIX}-${service}@${digest}`;
  }

  /**
   * A Lambda package of the service for the API-level function: its bundles, zipped once per deploy.
   * @param {string} service App name.
   * @returns {string} Absolute path of the zip.
   */
  lambdaPackage(service) {
    const zip = join(this.workDir, 'lambda', `${service}.zip`);
    this.zipped ??= new Set();
    if (!this.zipped.has(service)) {
      mkdirSync(join(this.workDir, 'lambda'), { recursive: true });
      this.must('python3', [
        '-I',
        '-m',
        'zipfile',
        '-c',
        zip,
        join(this.root, 'backend/dist', service),
      ]);
      this.zipped.add(service);
    }
    return zip;
  }

  /**
   * `terraform output -json` of one applied stack in the work tree.
   * @param {string} stack Stack folder.
   * @param {string} values Values folder under environments/dev.
   * @returns {object} The outputs, or nothing when there are none.
   */
  outputs(stack, values) {
    const code = join(this.tfRoot, 'stacks', stack);
    this.must('terraform', [
      `-chdir=${code}`,
      'init',
      '-input=false',
      '-reconfigure',
      `-backend-config=${join(this.tfRoot, 'environments', SimulatedDeploy.ENVIRONMENT, values, 'backend.tfvars')}`,
    ]);
    const text = this.capture('terraform', [
      `-chdir=${code}`,
      'output',
      '-json',
    ]);
    return text.trim() === '' ? {} : JSON.parse(text);
  }

  /**
   * One value of a backend file of the environment.
   * @param {string} file Path under environments/dev.
   * @param {string} name Key.
   * @returns {string} The value.
   */
  backendValue(file, name) {
    const text = readFileSync(
      join(
        this.root,
        'backend/infra/terraform/environments',
        SimulatedDeploy.ENVIRONMENT,
        file,
      ),
      'utf8',
    );
    const match = new RegExp(`^${name}\\s*=\\s*"([^"]+)"`, 'm').exec(text);
    if (match === null) throw new Error(`${file} has no ${name}`);
    return match[1];
  }

  /**
   * Runs `deploy-aws.sh` from the work tree with the emulator environment.
   * @param {string[]} args Its arguments.
   * @param {Record<string, string>} variables Extra variables.
   */
  deployAws(args, variables) {
    const result = this.runner.run(
      'bash',
      [join(this.root, SimulatedDeploy.DEPLOY_AWS), ...args],
      {
        cwd: this.root,
        env: { ...this.env, ...variables },
        inherit: true,
      },
    );
    if (result.status !== 0) {
      throw new Error(
        `deploy-aws.sh ${args.join(' ')} exited ${result.status}`,
      );
    }
  }

  /**
   * Runs a SQL statement in one database of the emulator PostgreSQL.
   * @param {string} database Database.
   * @param {string} sql Statement.
   * @param {boolean} [mayExist] Whether an error is accepted, as for a database that already exists.
   */
  psql(database, sql, mayExist = false) {
    const args = this.stack.composeArgs([
      'exec',
      '-T',
      'postgres',
      'psql',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      EmulatorStack.DATABASE_USER,
      '-d',
      database,
      '-qc',
      sql,
    ]);
    const result = this.runner.run(this.stack.engine.name(), args, {
      cwd: this.root,
      env: this.stack.composeEnvironment(),
    });
    if (result.status !== 0 && !mayExist) {
      throw new Error(
        `psql ${database}: ${sql.slice(0, 120)} failed\n${result.stdout}${result.stderr}`,
      );
    }
  }

  /**
   * Runs a command in one emulator container and throws when it fails.
   * @param {string} service Compose service of the emulator stack.
   * @param {string[]} command Command.
   */
  exec(service, command) {
    this.stack.compose(['exec', '-T', service, ...command]);
  }

  /**
   * Runs an engine command and throws when it fails.
   * @param {string[]} args Engine arguments.
   * @returns {string} Its output.
   */
  engine(args) {
    return this.must(this.stack.engine.name(), args);
  }

  /**
   * Runs an engine command and reports whether it exited 0.
   * @param {string[]} args Engine arguments.
   * @returns {boolean} Whether it passed.
   */
  probe(args) {
    return (
      this.runner.run(this.stack.engine.name(), args, {
        cwd: this.root,
        env: this.env,
      }).status === 0
    );
  }

  /**
   * Runs a command and throws when it fails.
   * @param {string} command Executable.
   * @param {string[]} args Arguments.
   * @returns {string} Its output.
   */
  must(command, args) {
    const result = this.runner.run(command, args, {
      cwd: this.root,
      env: this.env,
    });
    if (result.status !== 0) {
      throw new Error(
        `${command} ${args.join(' ').slice(0, 160)} failed\n${result.stdout}${result.stderr}`,
      );
    }
    return result.stdout;
  }

  /**
   * Runs a read and returns its output.
   * @param {string} command Executable.
   * @param {string[]} args Arguments.
   * @returns {string} Its output.
   */
  capture(command, args) {
    return this.must(command, args);
  }

  /**
   * Repeats a probe until it passes.
   * @param {string} what What is awaited, for the error.
   * @param {string} container Container whose last log lines the error carries.
   * @param {() => boolean} probe Returns true once ready.
   * @throws Error when it never passes.
   */
  until(what, container, probe) {
    for (
      let attempt = 0;
      attempt < SimulatedDeploy.PROBE_ATTEMPTS;
      attempt += 1
    ) {
      if (probe()) return;
      this.sleeper.sleep(SimulatedDeploy.PROBE_DELAY_MS);
    }
    const logs = this.runner.run(
      this.stack.engine.name(),
      ['logs', '--tail', SimulatedDeploy.LOG_LINES, container],
      { cwd: this.root, env: this.env },
    );
    throw new Error(
      `${what} was not ready after ${SimulatedDeploy.PROBE_ATTEMPTS} attempts\n${logs.stdout}${logs.stderr}`,
    );
  }
}
