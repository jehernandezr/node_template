import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { ArtifactManifest } from '../scripts/artifact-manifest.ts';
import { SmokeEnvironment } from './artifact-smoke.ts';
import {
  EmulatorCertificates,
  EmulatorEndpoints,
  EmulatorStack,
} from './emulator.ts';
import { OneOffTask } from '../scripts/one-off-task.ts';
import { PlanChanges, type PlanChange } from '../scripts/plan-changes.ts';
import {
  EmulatorRuntimeEnvironment,
  SimulatedDeploy,
  type RuntimeSettings,
  TerraformPluginRetry,
} from './simulated-deploy.ts';
import type { CommandRunner } from '../scripts/command-runner.ts';
import type { Sleeper } from './artifact-smoke.ts';
import type { ContainerEngine, EmulatorTerraform } from './emulator.ts';

/**
 * The registry container that stands for the ECR data plane, which Moto lacks (`registry` in runtime.json). It holds
 * the image of each emulated account under `<account id>/<repository>`, copies an image between accounts by digest
 * as `crane copy` does, keeping the manifest bytes and so the digest, and records each image in Moto under its tag
 * with that digest, so `aws ecr describe-images` reads it as ECR would.
 */
export class EmulatorRegistry {
  root: string;
  runner: CommandRunner;
  engine: ContainerEngine;
  sleeper: Sleeper;
  env: NodeJS.ProcessEnv;
  workDir: string;
  settings: { image: string; port: string };
  images: Set<string>;

  static CONTAINER = `${SimulatedDeploy.PREFIX}-registry`;
  static INTERNAL_PORT = '5000';
  static MEMORY = '128m';
  static ECR =
    /^(\d{12})\.dkr\.ecr\.[a-z0-9-]+\.amazonaws\.com\/([a-z0-9._/-]+?)(?:@(sha256:[0-9a-f]{64})|:([A-Za-z0-9_.-]+))$/;
  static ACCEPT = [
    'application/vnd.oci.image.manifest.v1+json',
    'application/vnd.docker.distribution.manifest.v2+json',
  ].join(', ');
  static MOUNTED = '201';
  static PODMAN = 'podman';

  /**
   * @param options The repository, the
   *   commands, the engine, the environment of the AWS CLI on the host, a folder for the manifests it uploads and the
   *   `registry` settings of runtime.json.
   */
  constructor(options: {
    root: string;
    runner: CommandRunner;
    engine: ContainerEngine;
    sleeper: Sleeper;
    env: NodeJS.ProcessEnv;
    workDir: string;
    settings: { image: string; port: string };
  }) {
    this.root = options.root;
    this.runner = options.runner;
    this.engine = options.engine;
    this.sleeper = options.sleeper;
    this.env = options.env;
    this.workDir = options.workDir;
    this.settings = options.settings;
    this.images = new Set();
  }

  /**
   * The registry as the engine of the host reaches it.
   * @returns `127.0.0.1:<port>`.
   */
  host(): string {
    return `${EmulatorEndpoints.HOST}:${this.settings.port}`;
  }

  /**
   * The parts of an ECR image reference.
   * @param reference `<account>.dkr.ecr.<region>.amazonaws.com/<repository>` with `@<digest>` or `:<tag>`.
   * @returns Its parts.
   * @throws Error when it is not an ECR reference.
   */
  static parse(reference: string): {
    account: string;
    repository: string;
    digest: string | undefined;
    tag: string | undefined;
  } {
    const match = EmulatorRegistry.ECR.exec(reference);
    if (match === null) {
      throw new Error(`${reference} is not an ECR image reference`);
    }
    return {
      account: match[1],
      repository: match[2],
      digest: match[3],
      tag: match[4],
    };
  }

  /** Starts the registry on the emulator network unless it runs, and waits until it answers. */
  start() {
    if (!this.running()) {
      this.must(this.engine.name(), [
        'run',
        '-d',
        '--name',
        EmulatorRegistry.CONTAINER,
        '--network',
        EmulatorStack.PROJECT,
        '--label',
        `${SimulatedDeploy.LABEL}=runtime`,
        ...(this.engine.limitsMemory()
          ? ['--memory', EmulatorRegistry.MEMORY]
          : []),
        '-p',
        `${this.host()}:${EmulatorRegistry.INTERNAL_PORT}`,
        this.settings.image,
      ]);
    }
    for (
      let attempt = 0;
      attempt < SimulatedDeploy.PROBE_ATTEMPTS;
      attempt += 1
    ) {
      if (
        this.answer('curl', [
          '-fsS',
          '-o',
          '/dev/null',
          `http://${this.host()}/v2/`,
        ]).status === 0
      ) {
        return;
      }
      this.sleeper.sleep(SimulatedDeploy.PROBE_DELAY_MS);
    }
    throw new Error('the registry that stands for ECR did not answer');
  }

  /**
   * Whether the registry container runs.
   * @returns True when it does.
   */
  running(): boolean {
    return (
      this.answer(this.engine.name(), [
        'container',
        'inspect',
        EmulatorRegistry.CONTAINER,
      ]).status === 0
    );
  }

  /** Removes the registry container and every image this run tagged or pulled from it. */
  stop() {
    for (const image of this.images) {
      this.answer(this.engine.name(), ['rmi', image]);
    }
    this.images.clear();
    this.answer(this.engine.name(), ['rm', '-f', EmulatorRegistry.CONTAINER]);
  }

  /**
   * Pushes a local image to an account's repository under a tag, as `docker push` to ECR, and records it in Moto.
   * @param image Local image.
   * @param account Emulated account id.
   * @param repository Repository name.
   * @param tag Tag.
   * @returns The digest of the pushed manifest.
   */
  publish(
    image: string,
    account: string,
    repository: string,
    tag: string,
  ): string {
    const target = `${this.host()}/${account}/${repository}:${tag}`;
    this.must(this.engine.name(), ['tag', image, target]);
    this.images.add(target);
    this.must(this.engine.name(), ['push', ...this.insecure(), target]);
    const manifest = this.manifest(account, repository, tag);
    this.record(repository, tag, manifest);
    return manifest.digest;
  }

  /**
   * Copies an image by digest to another repository under a tag, as `crane copy` does: each blob is mounted from the
   * source and the manifest is written byte for byte, so the digest stays. Moto then records the image.
   * @param source ECR reference pinned by digest.
   * @param target ECR reference with a tag.
   * @throws Error when the source holds no manifest with that digest, or it is an index.
   */
  copy(source: string, target: string) {
    const from = EmulatorRegistry.parse(source);
    const to = EmulatorRegistry.parse(target);
    if (from.digest === undefined || to.tag === undefined) {
      throw new Error(
        'copy takes a source pinned by digest and a target with a tag',
      );
    }
    const manifest = this.manifest(from.account, from.repository, from.digest);
    if (manifest.digest !== from.digest) {
      throw new Error(`${source} answered the manifest ${manifest.digest}`);
    }
    const document = JSON.parse(manifest.body);
    if (document.manifests !== undefined) {
      throw new Error(
        `${source} is an index: the services publish one platform`,
      );
    }
    for (const blob of [document.config, ...document.layers]) {
      const status = this.must('curl', [
        '-sS',
        '-o',
        '/dev/null',
        '-w',
        '%{http_code}',
        '-X',
        'POST',
        `http://${this.host()}/v2/${to.account}/${to.repository}/blobs/uploads/?mount=${blob.digest}&from=${from.account}/${from.repository}`,
      ]).trim();
      if (status !== EmulatorRegistry.MOUNTED) {
        throw new Error(
          `the registry did not mount ${blob.digest} into ${to.repository}: ${status}`,
        );
      }
    }
    mkdirSync(this.workDir, { recursive: true });
    const file = join(this.workDir, 'manifest.json');
    writeFileSync(file, manifest.body);
    try {
      this.must('curl', [
        '-fsS',
        '-X',
        'PUT',
        '-H',
        `Content-Type: ${manifest.mediaType}`,
        '--data-binary',
        `@${file}`,
        `http://${this.host()}/v2/${to.account}/${to.repository}/manifests/${to.tag}`,
      ]);
    } finally {
      rmSync(file, { force: true });
    }
    this.record(to.repository, to.tag, manifest);
  }

  /**
   * Pulls an image of an account by digest into the engine of the host.
   * @param image ECR reference pinned by digest.
   * @returns The local name of the pulled image.
   */
  pull(image: string): string {
    const { account, repository, digest } = EmulatorRegistry.parse(image);
    if (digest === undefined)
      throw new Error(`${image} is not pinned by digest`);
    const local = `${this.host()}/${account}/${repository}@${digest}`;
    this.must(this.engine.name(), ['pull', ...this.insecure(), local]);
    this.images.add(local);
    return local;
  }

  /**
   * One manifest as the registry serves it.
   * @param account Emulated account id.
   * @param repository Repository name.
   * @param reference Tag or digest.
   * @returns Its bytes, media type and digest.
   */
  manifest(
    account: string,
    repository: string,
    reference: string,
  ): { body: string; mediaType: string; digest: string } {
    const body = this.must('curl', [
      '-fsS',
      '-H',
      `Accept: ${EmulatorRegistry.ACCEPT}`,
      `http://${this.host()}/v2/${account}/${repository}/manifests/${reference}`,
    ]);
    return {
      body,
      mediaType: JSON.parse(body).mediaType,
      digest: `sha256:${createHash('sha256').update(body).digest('hex')}`,
    };
  }

  /**
   * Records an image in the ECR API of Moto under its tag, with the digest of its manifest.
   * @param repository Repository name.
   * @param tag Tag.
   * @param manifest The manifest: its bytes (`body`), `mediaType` and `digest`.
   */
  record(
    repository: string,
    tag: string,
    manifest: { body: string; mediaType: string; digest: string },
  ) {
    this.must('aws', [
      'ecr',
      'put-image',
      '--repository-name',
      repository,
      '--image-tag',
      tag,
      '--image-manifest',
      manifest.body,
      '--image-manifest-media-type',
      manifest.mediaType,
      '--image-digest',
      manifest.digest,
    ]);
  }

  /**
   * The engine flags that let it reach the registry over plain HTTP: Docker allows a registry on the loopback, Podman
   * needs them.
   * @returns The flags.
   */
  insecure(): string[] {
    return this.engine.name() === EmulatorRegistry.PODMAN
      ? ['--tls-verify=false']
      : [];
  }

  /**
   * Runs a command and returns its result.
   * @param command Executable.
   * @param args Arguments.
   * @returns The result.
   */
  answer(
    command: string,
    args: string[],
  ): { status: number; stdout: string; stderr: string } {
    return this.runner.run(command, args, { cwd: this.root, env: this.env });
  }

  /**
   * Runs a command and throws when it fails.
   * @param command Executable.
   * @param args Arguments.
   * @returns Its output.
   */
  must(command: string, args: string[]): string {
    const result = this.answer(command, args);
    if (result.status !== 0) {
      throw new Error(
        `${command} ${args.join(' ').slice(0, 160)} failed\n${result.stdout}${result.stderr}`,
      );
    }
    return result.stdout;
  }
}

/**
 * One emulated account of the staging rehearsal, deployed by the pipeline's own `deploy-environment.sh` and
 * `promote-service.sh`. It runs the steps runtime.json lists under `pipeline` in their place: a one-off task as a
 * container of the promoted image, the services from the task definitions the service stack registered, the copy of
 * an image through the registry container, and the suite through the gateway. Every other step of the scripts runs as
 * it does against AWS.
 */
export class EmulatedAccount extends SimulatedDeploy {
  registry: EmulatorRegistry;
  stateDir: string;
  accountDir: string;
  artifactsDir: string;

  static override ACCOUNTS = 'accounts' as const;
  static ONE_OFF_LOG = 'one-off.log';
  static BOOTSTRAPPED = 'bootstrapped';
  static WORKER_SUFFIX = '-worker';
  static ALARM_EMAIL = 'alarms@rehearsal.test';
  static REGION = 'us-east-1';
  static SCRIPTS = 'backend/infra/scripts';
  static SMOKE_BASE_URL = 'SMOKE_BASE_URL';
  static SMOKE_MOTO_URL = 'SMOKE_MOTO_URL';
  static VARIABLE = /^(TF_VAR_[a-z_]+)=(.*)$/;

  /**
   * @param options
   *   Those of the simulated deploy, with the environment of the account, the registry and the state folder of the
   *   emulator, which the commands the pipeline scripts start read again.
   */
  constructor(
    options: ConstructorParameters<typeof SimulatedDeploy>[0] & {
      registry: EmulatorRegistry;
      stateDir: string;
    },
  ) {
    super(options);
    this.registry = options.registry;
    this.stateDir = options.stateDir;
    this.accountDir = join(
      this.workDir,
      EmulatedAccount.ACCOUNTS,
      this.environment,
    );
    this.artifactsDir = join(this.accountDir, 'artifacts');
    this.env = {
      ...this.env,
      TF_ROOT: this.tfRoot,
      PLAN_DIR: this.planDir,
      TF_VAR_alarm_email: EmulatedAccount.ALARM_EMAIL,
    };
  }

  /**
   * Runs a one-off task as ECS would run the task definition `run-one-off-task.sh` registers: a container of its
   * image, pulled by digest from the registry, with its command, its variables and its secrets read from the
   * account, on the emulator network. Before the first one it runs the database bootstrap the data stack would invoke.
   * @param taskFile File with the service-base task output.
   * @param kind `migrate`, `signing-keys` or `seed`.
   * @param family Task definition family, `<ECR_PREFIX>-<service>-<kind>`.
   * @param image Image pinned by digest.
   */
  oneOffTask(taskFile: string, kind: string, family: string, image: string) {
    this.ensureBootstrapped();
    const task = JSON.parse(readFileSync(taskFile, 'utf8'));
    const [container] = new OneOffTask(task, kind).definition(
      family,
      image,
      EmulatedAccount.REGION,
    ).containerDefinitions;
    const service = this.serviceOf(family, kind);
    this.log(`== ${this.environment} ${service}: one-off ${kind}`);
    const file = this.writeEnvFile(
      `${service}-one-off`,
      this.runtime().forService(
        service,
        EmulatedAccount.pairs(container.environment, 'value'),
        this.resolveSecrets(
          EmulatedAccount.pairs(container.secrets, 'valueFrom'),
        ),
      ),
    );
    this.engine([
      'run',
      '--rm',
      '--network',
      EmulatorStack.PROJECT,
      '--label',
      `${SimulatedDeploy.LABEL}=one-off`,
      ...this.memoryLimit(),
      ...this.caMount(),
      '--env-file',
      file,
      this.registry.pull(container.image),
      ...container.command,
    ]);
    mkdirSync(this.accountDir, { recursive: true });
    appendFileSync(
      join(this.accountDir, EmulatedAccount.ONE_OFF_LOG),
      `${kind} ${service}\n`,
    );
  }

  /**
   * The one-off tasks this account ran, in order.
   * @returns One `<kind> <service>` per task.
   */
  oneOffTasks(): string[] {
    const file = join(this.accountDir, EmulatedAccount.ONE_OFF_LOG);
    return existsSync(file)
      ? readFileSync(file, 'utf8').split('\n').filter(Boolean)
      : [];
  }

  /**
   * The service of a one-off task family.
   * @param family `<ECR_PREFIX>-<service>-<kind>`.
   * @param kind The kind.
   * @returns The service.
   * @throws Error when the family names no service of the environment.
   */
  serviceOf(family: string, kind: string): string {
    const prefix = `${this.env.ECR_PREFIX}-`;
    const service = family.startsWith(prefix)
      ? family.slice(prefix.length, -(kind.length + 1))
      : '';
    if (!this.services.includes(service)) {
      throw new Error(`${family} names no service of ${this.environment}`);
    }
    return service;
  }

  /** Runs the database bootstrap of the data stack of this account once, before its first one-off task. */
  ensureBootstrapped() {
    const marker = join(this.accountDir, EmulatedAccount.BOOTSTRAPPED);
    if (existsSync(marker)) return;
    this.bootstrapDatabases();
    this.expectReplica();
    mkdirSync(this.accountDir, { recursive: true });
    writeFileSync(marker, '');
  }

  /**
   * Runs a service as ECS would run the services its service stack registered, and checks it as the stability check
   * does: its API and one worker, each a container of the task definition of its ECS service, with the image that
   * definition pins, pulled by digest. The worker is the first ECS service, by key, that runs the worker bundle; it
   * drops `QUEUE_URL` and polls every queue of the service, as in the simulated deploy (ADR 0049). It waits until the API answers ready, then starts the gateway once every service of
   * the environment runs, so the gateway resolves the containers that run now.
   * @param service App name.
   * @param baseFile File with the service-base outputs.
   * @throws Error when the service has no API on Fargate or never answers ready.
   */
  serviceStable(service: string, baseFile: string) {
    const base = JSON.parse(readFileSync(baseFile, 'utf8'));
    const cluster = base.migrate_task.value.cluster_arn;
    const ecs =
      this.outputs('service', `services/${service}`).ecs_services?.value ?? {};
    if (ecs[SimulatedDeploy.API] === undefined) {
      throw new Error(
        `${service} has no API on Fargate: the rehearsal runs the Fargate APIs`,
      );
    }
    const containers = Object.fromEntries(
      Object.entries(ecs).map(([key, value]) => [
        key,
        this.taskContainer(cluster, value.name),
      ]),
    );
    const worker = Object.keys(ecs)
      .sort()
      .find(
        (key) =>
          key !== SimulatedDeploy.API &&
          (containers[key].command ?? []).join(' ') ===
            SimulatedDeploy.WORKER_COMMAND.join(' '),
      );
    const processes = [
      { name: service, container: containers[SimulatedDeploy.API] },
      ...(worker === undefined
        ? []
        : [
            {
              name: `${service}${EmulatedAccount.WORKER_SUFFIX}`,
              container: containers[worker],
            },
          ]),
    ];
    this.log(
      `== ${this.environment} ${service}: ${processes.map((process) => process.name).join(', ')}`,
    );
    for (const process of processes) {
      const { container } = process;
      const environment = EmulatedAccount.pairs(container.environment, 'value');
      if (process.name !== service)
        delete environment[SimulatedDeploy.QUEUE_URL];
      this.writeEnvFile(
        process.name,
        this.runtime().forService(
          service,
          environment,
          this.resolveSecrets(
            EmulatedAccount.pairs(container.secrets, 'valueFrom'),
          ),
        ),
      );
      const name = `${SimulatedDeploy.PREFIX}-${process.name}`;
      this.runner.run(this.stack.engine.name(), ['rm', '-f', name], {
        cwd: this.root,
        env: this.env,
      });
      this.engine([
        'run',
        '-d',
        '--name',
        name,
        '--network',
        EmulatorStack.PROJECT,
        '--network-alias',
        process.name,
        '--label',
        `${SimulatedDeploy.LABEL}=runtime`,
        ...this.memoryLimit(),
        ...this.caMount(),
        '--env-file',
        join(this.envDir, `${process.name}.env`),
        this.registry.pull(container.image),
        ...(container.command ?? []),
      ]);
    }
    this.untilReady(service);
    if (
      this.services.every((name) =>
        this.probe([
          'container',
          'inspect',
          `${SimulatedDeploy.PREFIX}-${name}`,
        ]),
      )
    ) {
      this.startGateway();
    }
  }

  /**
   * The first container of the task definition an ECS service runs, as Moto holds it.
   * @param cluster Cluster ARN.
   * @param name ECS service name.
   * @returns The container.
   */
  taskContainer(
    cluster: string,
    name: string,
  ): {
    image: string;
    command?: string[];
    environment?: Record<string, string>[];
    secrets?: Record<string, string>[];
  } {
    const definition = this.capture('aws', [
      'ecs',
      'describe-services',
      '--cluster',
      cluster,
      '--services',
      name,
      '--query',
      'services[0].taskDefinition',
      '--output',
      'text',
    ]).trim();
    return JSON.parse(
      this.capture('aws', [
        'ecs',
        'describe-task-definition',
        '--task-definition',
        definition,
        '--query',
        'taskDefinition.containerDefinitions[0]',
        '--output',
        'json',
      ]),
    );
  }

  /**
   * An ECS name and value list as an object.
   * @param pairs The list, each with its `name`.
   * @param field `value` or `valueFrom`.
   * @returns Value by name.
   */
  static pairs(
    pairs: Record<string, string>[] | undefined,
    field: string,
  ): Record<string, string> {
    return Object.fromEntries(
      (pairs ?? []).map((pair) => [pair.name, pair[field]]),
    );
  }

  /**
   * The variables of a stack for its plan and its destroy: those verify-artifacts.sh wrote for a service stack.
   * @param args Stack, and service for a service stack.
   * @returns The variables.
   */
  override variablesOf(args: string[]): Record<string, string> {
    const file = join(this.artifactsDir, `${args[1]}.env`);
    if (args[0] !== 'service' || !existsSync(file)) return {};
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line) => EmulatedAccount.VARIABLE.exec(line))
        .filter((match) => match !== null)
        .map((match) => [match[1], match[2].replace(/^'(.*)'$/, '$1')]),
    );
  }

  /**
   * The environment of the pipeline scripts in this account: the account itself, the inputs the workflow passes, and
   * for each step runtime.json lists under `pipeline` the variable that replaces it, and nothing else.
   * @param inputs The inputs of the script, such as `MANIFEST` and `PREVIEW_DIR`.
   * @returns The environment.
   */
  pipelineEnvironment(inputs: Record<string, string>): NodeJS.ProcessEnv {
    return {
      ...this.env,
      ...this.swaps(),
      ARTIFACTS_DIR: this.artifactsDir,
      EMULATOR_STATE_DIR: this.stateDir,
      EMULATOR_INTERNAL_SECRET: this.internalSecret,
      EMULATOR_GATEWAY_PORT: this.gatewayPort,
      NX_DAEMON: 'false',
      ...inputs,
    };
  }

  /**
   * The variables that replace the steps runtime.json lists under `pipeline`: a command of the repository for each
   * step that has one, the gateway as the origin of the suite and Moto as its mailbox.
   * @returns Variable by name.
   */
  swaps(): Record<string, string> {
    const values: Record<string, string> = {
      [EmulatedAccount.SMOKE_BASE_URL]: `http://${EmulatorEndpoints.HOST}:${this.gatewayPort}`,
      [EmulatedAccount.SMOKE_MOTO_URL]: this.mailUrl(),
    };
    return Object.fromEntries(
      Object.entries(this.settings.pipeline).map(([name, swap]) => [
        name,
        values[name] ?? join(this.root, swap.command!),
      ]),
    );
  }

  /**
   * Runs one pipeline script of the repository in this account, again when Terraform could not start a provider
   * plugin in time.
   * @param script Script name under backend/infra/scripts.
   * @param args Its arguments.
   * @param inputs Its inputs.
   * @param shown Whether its output goes to the terminal; otherwise it is returned.
   * @param policy The retry policy of {@link TerraformPluginRetry.run}.
   * @returns The
   *   result of its last run.
   */
  script(
    script: string,
    args: string[],
    inputs: Record<string, string>,
    shown: boolean = true,
    policy: object = {},
  ): {
    status: number;
    stdout: string;
    stderr: string;
    attempts: number;
    pluginTimeout: boolean;
  } {
    mkdirSync(this.accountDir, { recursive: true });
    mkdirSync(dirname(this.retry.transcript), { recursive: true });
    return this.retry.run(
      [script, ...args].join(' '),
      'bash',
      [join(this.root, EmulatedAccount.SCRIPTS, script), ...args],
      {
        cwd: this.root,
        env: this.pipelineEnvironment(inputs),
        inherit: shown,
      },
      policy,
    );
  }
}

/**
 * The staging rehearsal of ADR 0050, run by the simulated deploy after its `dev` deploy: the artifacts of two builds
 * published to the emulated `dev` account, then the `staging` values deployed to a second emulated account by the
 * pipeline's own scripts, as `deploy.yml` calls them: the first `global` apply of `first-deploy.md`, the preview, the
 * promotion by digest, the deploy with `deploy-smoke`, a second preview that must change nothing, a rollback and a
 * roll forward with `rollback_to`, the restore drill of `restore-drill.md`, and the `prod` preview on a third account
 * with empty state. It ends with the destroy of every `staging` stack. A promotion of a changed digest, a deploy of a
 * manifest the account does not hold, a rollback that would plan more than the service stacks or run a one-off task,
 * a `staging` service started with a fake provider and a `prod` preview that applied something each stop it.
 */
export class StagingRehearsal {
  options: {
    root: string;
    stack: EmulatorStack;
    terraform: Pick<EmulatorTerraform, 'prepare' | 'undeletableTypes'>;
    endpoints: EmulatorEndpoints;
    runner: CommandRunner;
    sleeper: Sleeper;
    log: (line: string) => void;
    env: NodeJS.ProcessEnv;
    workDir: string;
    stateDir: string;
    gatewayPort: string;
  };
  root: string;
  runner: CommandRunner;
  log: (line: string) => void;
  settings: RuntimeSettings;
  internalSecret: string;
  registry: EmulatorRegistry;
  staging: EmulatedAccount | undefined;

  static STAGING = 'staging';
  static PROD = 'prod';
  static TAMPERED = `sha256:${'0'.repeat(64)}`;
  static SERVICE_LABEL = /^services-[a-z0-9-]+\.changes\.json$/;
  static PREVIEW_KEYS = ['changes', 'unplanned', 'waitsFor'];
  static PREVIEW_OF: Record<string, string> = {
    deploy: 'preview',
    rollback: 'rollback-preview',
  };
  static CHANGE_KEYS = ['actions', 'address'];
  static FAKE_PROVIDER = {
    service: 'billing',
    variable: 'BILLING_PAYMENT_PROVIDER',
    value: 'fake',
  };
  static FAKE_TIMEOUT_SECONDS = '120';
  static TIMED_OUT = 124;
  static DEPLOY_ENVIRONMENT = 'DEPLOY_ENVIRONMENT';
  static DRILL_SERVICE = 'tasks';
  static DRILL_TABLE = 'tasks';
  static RESTORED = '_restore';
  static LAST_MIGRATION =
    'SELECT name FROM migrations ORDER BY id DESC LIMIT 1';
  static CHANGES = '.changes.json';
  static NAME_PREFIX = /^name_prefix\s*=\s*"([^"]+)"/m;
  static DOMAIN = /^domain\s*=\s*"([^"]+)"/m;
  static CLUSTER_NODES = [
    'valkey-cluster-1',
    'valkey-cluster-2',
    'valkey-cluster-3',
  ];

  /**
   * @param options What the simulated deploy runs on, and the state folder of the
   *   emulator.
   */
  constructor(options: {
    root: string;
    stack: EmulatorStack;
    terraform: Pick<EmulatorTerraform, 'prepare' | 'undeletableTypes'>;
    endpoints: EmulatorEndpoints;
    runner: CommandRunner;
    sleeper: Sleeper;
    log: (line: string) => void;
    env: NodeJS.ProcessEnv;
    workDir: string;
    stateDir: string;
    gatewayPort: string;
  }) {
    this.options = options;
    this.root = options.root;
    this.runner = options.runner;
    this.log = options.log;
    this.settings = EmulatorRuntimeEnvironment.read(options.root);
    this.internalSecret = SmokeEnvironment.secret();
    this.registry = new EmulatorRegistry({
      root: options.root,
      runner: options.runner,
      engine: options.stack.engine,
      sleeper: options.sleeper,
      env: SimulatedDeploy.emulatorOnly(
        options.env,
        options.stack.ports(),
        options.endpoints,
      ),
      workDir: join(options.workDir, EmulatedAccount.ACCOUNTS),
      settings: this.settings.registry,
    });
  }

  /**
   * One emulated account of the rehearsal.
   * @param environment `staging` or `prod`.
   * @returns The account.
   */
  account(environment: string): EmulatedAccount {
    return new EmulatedAccount({
      ...this.options,
      environment,
      registry: this.registry,
      internalSecret: this.internalSecret,
      build: false,
      keep: true,
    });
  }

  /**
   * Runs the rehearsal after the `dev` deploy, on the same emulator, from empty account folders, so no marker, task
   * log or preview of an earlier run counts.
   * @param dev The `dev` deploy, applied and running.
   * @throws Error naming the first step that failed.
   */
  run(dev: SimulatedDeploy) {
    this.log('== staging rehearsal');
    rmSync(join(this.options.workDir, EmulatedAccount.ACCOUNTS), {
      recursive: true,
      force: true,
    });
    this.registry.start();
    const commits = this.commits(dev);
    const manifests = this.publish(dev, commits);
    dev.stopServices();
    this.freshDataPlane(dev);
    const staging = this.account(StagingRehearsal.STAGING);
    this.staging = staging;
    staging.overrideValues();
    staging.createStateBucket();
    staging.planAndApply(['global'], 'global');
    const target = this.globalInputs(staging);
    const promotion = { ...target, ...this.sourceInputs(dev) };
    this.expectTamperedPromotionStopped(
      staging,
      manifests[SimulatedDeploy.NEXT],
      promotion,
    );
    this.pipeline(
      staging,
      'preview',
      manifests[SimulatedDeploy.NEXT],
      target,
      'preview',
    );
    for (const release of [SimulatedDeploy.RELEASE, SimulatedDeploy.NEXT]) {
      this.promote(staging, manifests[release], promotion);
    }
    this.expectTamperedDeployStopped(
      staging,
      manifests[SimulatedDeploy.NEXT],
      target,
    );
    this.pipeline(
      staging,
      'deploy',
      manifests[SimulatedDeploy.NEXT],
      target,
      'preview',
    );
    staging.applied = [
      ...SimulatedDeploy.SHARED_STACKS.map((stack) => [stack]),
      ...staging.services.flatMap((service) => [
        ['service-base', service],
        ['service', service],
      ]),
    ];
    this.expectStagingConfiguration(staging);
    this.expectNoChanges(staging, manifests[SimulatedDeploy.NEXT], target);
    this.rollTo(staging, commits[SimulatedDeploy.RELEASE], target, 'rollback');
    this.rollTo(staging, commits[SimulatedDeploy.NEXT], target, 'roll forward');
    this.restoreDrill(staging);
    this.prodPreview(manifests[SimulatedDeploy.NEXT]);
    staging.stopServices();
    this.decommission(staging, target);
    staging.destroyAll();
    this.log(
      'The staging account is destroyed, and the prod account holds no state.',
    );
  }

  /**
   * Prepares the account for the destroy as decommissioning an environment would, since the `staging` values keep
   * every protection: deletion protection off on its database instances and load balancers, and its repositories and
   * artifacts bucket emptied, every object version included.
   * @param account The account.
   * @param target The inputs of the account: `ECR_PREFIX` and `ARTIFACTS_BUCKET`.
   */
  decommission(account: EmulatedAccount, target: Record<string, string>) {
    const prefix = target.ECR_PREFIX;
    const names = (args: string[]): string[] =>
      account
        .capture('aws', [...args, '--output', 'text'])
        .split(/\s+/)
        .filter((name) => name !== '' && name !== 'None');
    for (const instance of names([
      'rds',
      'describe-db-instances',
      '--query',
      `DBInstances[?starts_with(DBInstanceIdentifier, '${prefix}')].DBInstanceIdentifier`,
    ])) {
      account.must('aws', [
        'rds',
        'modify-db-instance',
        '--db-instance-identifier',
        instance,
        '--no-deletion-protection',
        '--apply-immediately',
      ]);
    }
    for (const balancer of names([
      'elbv2',
      'describe-load-balancers',
      '--query',
      `LoadBalancers[?starts_with(LoadBalancerName, '${prefix}')].LoadBalancerArn`,
    ])) {
      account.must('aws', [
        'elbv2',
        'modify-load-balancer-attributes',
        '--load-balancer-arn',
        balancer,
        '--attributes',
        'Key=deletion_protection.enabled,Value=false',
      ]);
    }
    for (const service of account.services) {
      const repository = `${prefix}/${service}`;
      const images = JSON.parse(
        account.capture('aws', [
          'ecr',
          'list-images',
          '--repository-name',
          repository,
          '--query',
          'imageIds',
          '--output',
          'json',
        ]) || '[]',
      );
      if (images.length > 0) {
        account.must('aws', [
          'ecr',
          'batch-delete-image',
          '--repository-name',
          repository,
          '--image-ids',
          JSON.stringify(images),
        ]);
      }
    }
    const versions = JSON.parse(
      account.capture('aws', [
        's3api',
        'list-object-versions',
        '--bucket',
        target.ARTIFACTS_BUCKET,
        '--output',
        'json',
      ]) || '{}',
    );
    const objects = [
      ...(versions.Versions ?? []),
      ...(versions.DeleteMarkers ?? []),
    ].map(({ Key, VersionId }) => ({ Key, VersionId }));
    if (objects.length > 0) {
      account.must('aws', [
        's3api',
        'delete-objects',
        '--bucket',
        target.ARTIFACTS_BUCKET,
        '--delete',
        JSON.stringify({ Objects: objects }),
      ]);
    }
    this.log(
      `Lifted the protections of ${account.environment} and emptied its artifacts for the destroy.`,
    );
  }

  /** Stops the containers of the rehearsal and the registry, and removes the images it pulled or tagged. */
  cleanUp() {
    this.staging?.stopServices();
    this.registry.stop();
  }

  /**
   * The commits of the two builds: the checked out commit for the release image, and an id derived from it for the
   * newer image, which stands for the next commit of main.
   * @param dev The `dev` deploy.
   * @returns Commit by release.
   */
  commits(dev: SimulatedDeploy): Record<string, string> {
    const head = dev.must('git', ['rev-parse', 'HEAD']).trim();
    return {
      [SimulatedDeploy.RELEASE]: head,
      [SimulatedDeploy.NEXT]: createHash('sha256')
        .update(`${head}:${SimulatedDeploy.NEXT}`)
        .digest('hex')
        .slice(0, head.length),
    };
  }

  /**
   * Publishes both builds to the emulated `dev` account as the build job of `deploy.yml` does with
   * `publish-service.sh`: each image under `sha-<commit>` in its repository, each Lambda package under
   * `lambda/<service>/<commit>.zip` with its SHA-256 as metadata, and one manifest per commit.
   * @param dev The `dev` deploy.
   * @param commits Commit by release.
   * @returns Path of the manifest by release.
   */
  publish(
    dev: SimulatedDeploy,
    commits: Record<string, string>,
  ): Record<string, string> {
    const global = dev.outputs('global', 'global');
    const prefix = global.ecr_repository_prefix.value;
    const bucket = global.artifacts_bucket.value;
    const folder = join(dev.workDir, EmulatedAccount.ACCOUNTS, dev.environment);
    return Object.fromEntries(
      Object.entries(commits).map(([release, commit]) => {
        const entries = join(folder, `entries-${commit}`);
        rmSync(entries, { recursive: true, force: true });
        mkdirSync(entries, { recursive: true });
        for (const service of dev.services) {
          const digest = this.registry.publish(
            dev.image(service, release),
            dev.accountId,
            `${prefix}/${service}`,
            `sha-${commit}`,
          );
          const zip = dev.packageZip(service, release);
          const sha256 = createHash('sha256')
            .update(readFileSync(zip))
            .digest('hex');
          dev.must('aws', [
            's3',
            'cp',
            zip,
            `s3://${bucket}/lambda/${service}/${commit}.zip`,
            '--metadata',
            `sha256=${sha256}`,
          ]);
          rmSync(zip, { force: true });
          writeFileSync(
            join(entries, `${service}.json`),
            JSON.stringify({ digest, sha256 }),
          );
        }
        const file = join(folder, `artifact-manifest-${commit}.json`);
        writeFileSync(
          file,
          `${JSON.stringify(ArtifactManifest.fromEntries(commit, entries).toJSON())}\n`,
        );
        this.log(`Published the ${release} build of dev as ${commit}.`);
        return [release, file];
      }),
    );
  }

  /**
   * Gives the next account a data plane of its own, as its own RDS instance and serverless cache would: the
   * databases of `dev` are dropped, after its services stopped, and the Valkey cluster is emptied.
   * @param dev The `dev` deploy.
   */
  freshDataPlane(dev: SimulatedDeploy) {
    for (const database of dev.databases()) {
      dev.psql('postgres', `DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    }
    for (const node of StagingRehearsal.CLUSTER_NODES) {
      dev.stack.compose([
        'exec',
        '-T',
        StagingRehearsal.CLUSTER_NODES[0],
        'sh',
        '-c',
        `valkey-cli --tls --cacert ${EmulatorCertificates.containerCa()} -h ${node} -p 6379 FLUSHALL`,
      ]);
    }
  }

  /**
   * The inputs `read-global-outputs.sh` gives the workflow, from the `global` stack of the account.
   * @param account The account.
   * @returns The inputs.
   */
  globalInputs(account: SimulatedDeploy): {
    ECR_PREFIX: string;
    ARTIFACTS_BUCKET: string;
  } {
    const global = account.outputs('global', 'global');
    return {
      ECR_PREFIX: global.ecr_repository_prefix.value,
      ARTIFACTS_BUCKET: global.artifacts_bucket.value,
    };
  }

  /**
   * The promotion variables `deploy.yml` reads for `dev` as the source.
   * @param dev The `dev` deploy.
   * @returns The variables.
   */
  sourceInputs(dev: SimulatedDeploy): Record<string, string> {
    const inputs = this.globalInputs(dev);
    return {
      SOURCE_REGISTRY: `${dev.accountId}.dkr.ecr.${EmulatedAccount.REGION}.amazonaws.com`,
      SOURCE_ECR_PREFIX: inputs.ECR_PREFIX,
      SOURCE_ARTIFACTS_BUCKET: inputs.ARTIFACTS_BUCKET,
    };
  }

  /**
   * Runs `deploy-environment.sh` in an account and requires exit code 0 without a provider plugin timeout. A run that
   * met that timeout runs again: a preview, also when it passed, since it then records the stack as not planned; a
   * deploy or a rollback after its preview runs again, as an operator does when a stack applied by the failed run has
   * a state its preview did not plan.
   * @param account The account.
   * @param mode `preview`, `deploy`, `rollback-preview` or `rollback`.
   * @param manifest Path of the artifact manifest.
   * @param target The inputs of the account.
   * @param preview Folder name of the preview under the account.
   * @returns The preview folder.
   */
  pipeline(
    account: EmulatedAccount,
    mode: string,
    manifest: string,
    target: Record<string, string>,
    preview: string,
  ): string {
    this.log(`== deploy-environment.sh ${account.environment} ${mode}`);
    const folder = join(account.accountDir, preview);
    const reviewed = StagingRehearsal.PREVIEW_OF[mode];
    const clear = () => rmSync(folder, { recursive: true, force: true });
    if (reviewed === undefined) clear();
    const result = account.script(
      'deploy-environment.sh',
      [account.environment, mode],
      {
        ...target,
        MANIFEST: manifest,
        PREVIEW_DIR: folder,
      },
      true,
      reviewed === undefined
        ? { passedToo: true, beforeRetry: clear }
        : {
            beforeRetry: () =>
              this.pipeline(account, reviewed, manifest, target, preview),
          },
    );
    if (result.status !== 0 || result.pluginTimeout) {
      throw new Error(
        TerraformPluginRetry.failure(
          `deploy-environment.sh ${account.environment} ${mode}`,
          result,
        ),
      );
    }
    return folder;
  }

  /**
   * Promotes every service of a manifest with `promote-service.sh`.
   * @param account The target account.
   * @param manifest Path of the manifest.
   * @param inputs The source and target inputs.
   */
  promote(
    account: EmulatedAccount,
    manifest: string,
    inputs: Record<string, string>,
  ) {
    for (const service of new ArtifactManifest(
      JSON.parse(readFileSync(manifest, 'utf8')),
    ).services()) {
      const result = account.script(
        'promote-service.sh',
        [manifest, service],
        inputs,
      );
      if (result.status !== 0) {
        throw new Error(
          `promote-service.sh ${service} exited ${result.status}`,
        );
      }
    }
    this.log(`Promoted ${manifest} to ${account.environment}.`);
  }

  /**
   * A copy of a manifest whose first service names another digest.
   * @param account The account whose folder receives it.
   * @param manifest Path of the manifest.
   * @returns The tampered manifest and what it changes.
   */
  tampered(
    account: EmulatedAccount,
    manifest: string,
  ): { file: string; service: string; commit: string } {
    const document = JSON.parse(readFileSync(manifest, 'utf8'));
    const [service] = Object.keys(document.services).sort();
    document.services[service].digest = StagingRehearsal.TAMPERED;
    const file = join(account.accountDir, 'tampered-manifest.json');
    mkdirSync(account.accountDir, { recursive: true });
    writeFileSync(file, JSON.stringify(document));
    return { file, service, commit: document.commit };
  }

  /**
   * Requires that a manifest with a changed digest stops the promotion before anything reaches the account.
   * @param account The target account.
   * @param manifest Path of the real manifest.
   * @param inputs The source and target inputs.
   * @throws Error when the promotion goes on or the account holds the image afterwards.
   */
  expectTamperedPromotionStopped(
    account: EmulatedAccount,
    manifest: string,
    inputs: Record<string, string>,
  ) {
    const { file, service, commit } = this.tampered(account, manifest);
    if (
      account.script('promote-service.sh', [file, service], inputs, false)
        .status === 0
    ) {
      throw new Error(
        'the promotion of a manifest with a changed digest went on',
      );
    }
    const held = account.runner.run(
      'aws',
      [
        'ecr',
        'describe-images',
        '--repository-name',
        `${inputs.ECR_PREFIX}/${service}`,
        '--image-ids',
        `imageTag=sha-${commit}`,
      ],
      { cwd: account.root, env: account.env },
    );
    if (held.status === 0) {
      throw new Error(
        `the promotion of a changed digest left ${service} in ${account.environment}`,
      );
    }
    this.log(
      'A changed digest in the manifest stops the promotion before any copy.',
    );
  }

  /**
   * Requires that a deploy whose manifest names a digest the account does not hold stops before any plan.
   * @param account The account.
   * @param manifest Path of the real manifest.
   * @param target The inputs of the account.
   * @throws Error when the deploy goes on or a plan was written.
   */
  expectTamperedDeployStopped(
    account: EmulatedAccount,
    manifest: string,
    target: Record<string, string>,
  ) {
    const { file } = this.tampered(account, manifest);
    rmSync(account.planDir, { recursive: true, force: true });
    const result = account.script(
      'deploy-environment.sh',
      [account.environment, 'deploy'],
      {
        ...target,
        MANIFEST: file,
        PREVIEW_DIR: join(account.accountDir, 'preview'),
      },
      false,
    );
    if (result.status === 0 || !/Digest mismatch/.test(result.stderr)) {
      throw new Error(
        `a deploy of a changed digest did not stop at verify-artifacts.sh: ${result.stderr.slice(-400)}`,
      );
    }
    if (
      existsSync(account.planDir) &&
      readdirSync(account.planDir).length > 0
    ) {
      throw new Error('a deploy of a changed digest planned a stack');
    }
    this.log(
      'A changed digest in the manifest stops the deploy before any plan.',
    );
  }

  /**
   * Requires that every `staging` process runs with the `staging` environment, and that a fake payment provider in
   * it fails the start of billing (ADR 0046).
   * @param account The `staging` account.
   * @throws Error when a process has another environment, billing starts with the fake provider, or its start fails
   *   without the configuration error that names the provider variable for that environment.
   */
  expectStagingConfiguration(account: EmulatedAccount) {
    for (const service of account.services) {
      const file = join(account.envDir, `${service}.env`);
      const line = `${StagingRehearsal.DEPLOY_ENVIRONMENT}=${account.environment}`;
      if (!readFileSync(file, 'utf8').split('\n').includes(line)) {
        throw new Error(`${service} does not run with ${line}`);
      }
    }
    const { service, variable, value } = StagingRehearsal.FAKE_PROVIDER;
    const name = `${SimulatedDeploy.PREFIX}-${service}-fake-provider`;
    const image = account
      .capture(account.stack.engine.name(), [
        'container',
        'inspect',
        '--format',
        '{{.Config.Image}}',
        `${SimulatedDeploy.PREFIX}-${service}`,
      ])
      .trim();
    const started = account.runner.run(
      'timeout',
      [
        StagingRehearsal.FAKE_TIMEOUT_SECONDS,
        account.stack.engine.name(),
        'run',
        '--name',
        name,
        '--network',
        EmulatorStack.PROJECT,
        ...account.caMount(),
        '--env-file',
        join(account.envDir, `${service}.env`),
        '-e',
        `${variable}=${value}`,
        image,
      ],
      { cwd: account.root, env: account.env },
    );
    account.runner.run(account.stack.engine.name(), ['rm', '-f', name], {
      cwd: account.root,
      env: account.env,
    });
    if (started.status === 0 || started.status === StagingRehearsal.TIMED_OUT) {
      throw new Error(
        `${service} started in ${account.environment} with ${variable}=${value}`,
      );
    }
    const refusal = new RegExp(
      `${variable} must be [a-z ]+ in ${account.environment}`,
    );
    if (!refusal.test(`${started.stdout}${started.stderr}`)) {
      throw new Error(
        `${service} failed to start in ${account.environment} without the configuration error on ${variable}\n${started.stdout}${started.stderr}`,
      );
    }
    this.log(
      `Every ${account.environment} service runs with its environment, and ${variable}=${value} fails the start.`,
    );
  }

  /**
   * Previews every stack again and requires that no plan changes anything and every stack was planned.
   * @param account The account.
   * @param manifest Path of the manifest deployed.
   * @param target The inputs of the account.
   * @throws Error naming each stack whose plan changes something or that was not planned.
   */
  expectNoChanges(
    account: EmulatedAccount,
    manifest: string,
    target: Record<string, string>,
  ) {
    const folder = this.pipeline(
      account,
      'preview',
      manifest,
      target,
      'second-plan',
    );
    const problems = StagingRehearsal.previews(folder).flatMap(
      ([label, document]) => {
        if (document.unplanned === true) return [`${label} was not planned`];
        const count = PlanChanges.fromJSON(document).changes.length;
        return count === 0 ? [] : [`${label} changes ${count} addresses`];
      },
    );
    if (problems.length > 0) {
      throw new Error(
        `the second plan of ${account.environment} is not empty: ${problems.join('; ')}`,
      );
    }
    this.log(
      `The second plan of every ${account.environment} stack changes nothing.`,
    );
  }

  /**
   * Requires that a rollback preview planned only the service stacks.
   * @param preview The preview folder.
   * @param round `rollback` or `roll forward`, for the error.
   * @throws Error naming the other stacks the preview holds.
   */
  static requireOnlyServices(preview: string, round: string) {
    const others = readdirSync(preview).filter(
      (file) => !StagingRehearsal.SERVICE_LABEL.test(file),
    );
    if (others.length > 0) {
      throw new Error(
        `the ${round} planned more than the service stacks: ${others.join(', ')}`,
      );
    }
  }

  /**
   * Rolls the account to a commit deployed there before, as a run of `deploy.yml` with `rollback_to` does: the
   * manifest from the account with `artifact-manifest.sh`, the rollback preview, then the rollback with its suite.
   * Requires that the rollback preview, and the one the rollback applied after a rerun, planned only the service
   * stacks, that no one-off task ran and that every API runs the digest of the manifest.
   * @param account The account.
   * @param commit The commit.
   * @param target The inputs of the account.
   * @param round `rollback` or `roll forward`, for the log.
   * @throws Error when the rollback plans another stack, runs a one-off task or leaves another digest running.
   */
  rollTo(
    account: EmulatedAccount,
    commit: string,
    target: Record<string, string>,
    round: string,
  ) {
    this.log(`== ${round} of ${account.environment} to ${commit}`);
    const read = account.script(
      'artifact-manifest.sh',
      [account.environment, commit],
      target,
      false,
    );
    if (read.status !== 0) {
      throw new Error(
        `artifact-manifest.sh ${commit} exited ${read.status}: ${read.stderr.slice(-400)}`,
      );
    }
    const manifest = join(account.accountDir, `rollback-${commit}.json`);
    writeFileSync(manifest, read.stdout);
    const tasks = account.oneOffTasks().length;
    const preview = this.pipeline(
      account,
      'rollback-preview',
      manifest,
      target,
      'rollback-preview',
    );
    StagingRehearsal.requireOnlyServices(preview, round);
    StagingRehearsal.requireOnlyServices(
      this.pipeline(account, 'rollback', manifest, target, 'rollback-preview'),
      round,
    );
    const ran = account.oneOffTasks().slice(tasks);
    if (ran.length > 0) {
      throw new Error(`the ${round} ran one-off tasks: ${ran.join(', ')}`);
    }
    const document = new ArtifactManifest(JSON.parse(read.stdout));
    for (const service of account.services) {
      const image = account
        .capture(account.stack.engine.name(), [
          'container',
          'inspect',
          '--format',
          '{{.Config.Image}}',
          `${SimulatedDeploy.PREFIX}-${service}`,
        ])
        .trim();
      if (!image.endsWith(`@${document.entry(service).digest}`)) {
        throw new Error(`after the ${round}, ${service} runs ${image}`);
      }
    }
    this.log(
      `The ${round} planned only the service stacks, ran no one-off task and runs the digests of ${commit}.`,
    );
  }

  /**
   * The restore drill of `restore-drill.md` on the account, with a dump and restore standing for the point-in-time
   * restore, which no emulator has: the newest row of the drill table is the marker, each database of the drill
   * service is restored into a new database next to the running one, which stands for the new instance, and checked
   * (the marker is there, no row written after the dump, the last migration is that of the running database), and
   * the restored databases are dropped. The running databases are never touched, and the suite runs afterwards.
   * @param account The account.
   * @throws Error naming the first check that failed.
   */
  restoreDrill(account: EmulatedAccount) {
    this.log(`== restore drill of ${account.environment}`);
    const { catalog, shards } = account.placement(
      StagingRehearsal.DRILL_SERVICE,
    );
    const counts = Object.fromEntries(
      shards.map((shard) => [
        shard,
        account.psqlValue(
          shard,
          `SELECT count(*) FROM ${StagingRehearsal.DRILL_TABLE}`,
        ),
      ]),
    );
    const marker = shards
      .map((shard) => ({
        shard,
        id: account.psqlValue(
          shard,
          `SELECT id FROM ${StagingRehearsal.DRILL_TABLE} ORDER BY id DESC LIMIT 1`,
        ),
      }))
      .filter((row) => row.id !== '')
      .sort((left, right) => right.id.localeCompare(left.id))[0];
    if (marker === undefined) {
      throw new Error(
        `no row of ${StagingRehearsal.DRILL_TABLE} to use as the marker of the drill`,
      );
    }
    const databases = [catalog, ...shards];
    const migrations = Object.fromEntries(
      databases.map((database) => [
        database,
        account.psqlValue(database, StagingRehearsal.LAST_MIGRATION),
      ]),
    );
    for (const database of databases) {
      account.exec('postgres', [
        'pg_dump',
        '-U',
        EmulatorStack.DATABASE_USER,
        '--format=custom',
        `--file=/tmp/${database}.dump`,
        database,
      ]);
    }
    try {
      for (const database of databases) {
        const restored = `${database}${StagingRehearsal.RESTORED}`;
        account.psql('postgres', `CREATE DATABASE ${restored}`);
        account.exec('postgres', [
          'pg_restore',
          '-U',
          EmulatorStack.DATABASE_USER,
          '--exit-on-error',
          `--dbname=${restored}`,
          `/tmp/${database}.dump`,
        ]);
        if (
          account.psqlValue(restored, StagingRehearsal.LAST_MIGRATION) !==
          migrations[database]
        ) {
          throw new Error(
            `the restored ${database} has another last migration than the running one`,
          );
        }
        if (counts[database] !== undefined) {
          const rows = account.psqlValue(
            restored,
            `SELECT count(*) FROM ${StagingRehearsal.DRILL_TABLE}`,
          );
          if (rows !== counts[database]) {
            throw new Error(
              `the restored ${database} holds ${rows} rows, ${counts[database]} at the restore time`,
            );
          }
        }
      }
      const found = account.psqlValue(
        `${marker.shard}${StagingRehearsal.RESTORED}`,
        `SELECT count(*) FROM ${StagingRehearsal.DRILL_TABLE} WHERE id = '${marker.id}'`,
      );
      if (found !== '1') {
        throw new Error(
          `the restored ${marker.shard} does not hold the marker ${marker.id}`,
        );
      }
    } finally {
      for (const database of databases) {
        account.psql(
          'postgres',
          `DROP DATABASE IF EXISTS ${database}${StagingRehearsal.RESTORED} WITH (FORCE)`,
        );
        account.exec('postgres', ['rm', '-f', `/tmp/${database}.dump`]);
      }
    }
    this.log(
      `The restore drill of ${account.environment} recovered the marker ${marker.id}.`,
    );
    account.runSuite(`restore drill of ${account.environment}`);
  }

  /**
   * The `prod` preview on a third account with empty state, as the preview job of a first `prod` run: its state
   * bucket and the apex hosted zone stand for the prerequisites of `first-deploy.md`, and the global stack is not
   * applied, so its inputs are the names that stack would output. Requires that the preview applied nothing, that its
   * folder holds only addresses and actions, and logs the stacks it planned and those it could not plan yet. The
   * hosted zone and the state bucket are removed afterwards, also when the preview fails.
   * @param manifest Path of the manifest of the commit.
   * @throws Error when the preview fails, applies something or writes anything but changes.
   */
  prodPreview(manifest: string) {
    this.log('== prod preview');
    const prod = this.account(StagingRehearsal.PROD);
    prod.overrideValues();
    prod.createStateBucket();
    const common = readFileSync(
      join(
        this.root,
        'backend/infra/terraform/environments',
        StagingRehearsal.PROD,
        'common.tfvars',
      ),
      'utf8',
    );
    const namePrefix = StagingRehearsal.NAME_PREFIX.exec(common)![1];
    const zone = prod.stack
      .compose([
        ...prod.awslocal('localstack'),
        'route53',
        'create-hosted-zone',
        '--name',
        StagingRehearsal.DOMAIN.exec(common)![1],
        '--caller-reference',
        `rehearsal-${Date.now()}`,
        '--query',
        'HostedZone.Id',
        '--output',
        'text',
      ])
      .trim();
    try {
      const folder = this.pipeline(
        prod,
        'preview',
        manifest,
        { ECR_PREFIX: namePrefix, ARTIFACTS_BUCKET: `${namePrefix}-artifacts` },
        'preview',
      );
      const documents = StagingRehearsal.previews(folder);
      const strays = readdirSync(folder).filter(
        (file) => !file.endsWith(StagingRehearsal.CHANGES),
      );
      const extra = documents.flatMap(([label, document]) =>
        [
          ...Object.keys(document).filter(
            (key) => !StagingRehearsal.PREVIEW_KEYS.includes(key),
          ),
          ...(document.changes ?? []).flatMap((change) =>
            Object.keys(change).filter(
              (key) => !StagingRehearsal.CHANGE_KEYS.includes(key),
            ),
          ),
        ].map((key) => `${label}: ${key}`),
      );
      if (strays.length > 0 || extra.length > 0) {
        throw new Error(
          `the prod preview holds more than addresses and actions: ${[...strays, ...extra].join(', ')}`,
        );
      }
      const planned = documents
        .filter(([, document]) => document.unplanned !== true)
        .map(([label]) => label);
      const unplanned = documents
        .filter(([, document]) => document.unplanned === true)
        .map(([label]) => label);
      this.log(
        `The prod preview planned ${planned.join(', ')}; not planned yet: ${unplanned.join(', ') || 'none'}.`,
      );
      const bucket = prod.backendValue('global/backend.tfvars', 'bucket');
      const held = prod.stack
        .compose([
          ...prod.awslocal('localstack'),
          's3api',
          'list-objects-v2',
          '--bucket',
          bucket,
          '--query',
          'length(Contents || `[]`)',
          '--output',
          'text',
        ])
        .trim();
      if (held !== '0') {
        throw new Error(`the prod preview left ${held} objects in ${bucket}`);
      }
    } finally {
      prod.stack.compose([
        ...prod.awslocal('localstack'),
        'route53',
        'delete-hosted-zone',
        '--id',
        zone,
      ]);
      prod.stack.compose([
        ...prod.awslocal('localstack'),
        's3',
        'rb',
        `s3://${prod.backendValue('global/backend.tfvars', 'bucket')}`,
        '--force',
      ]);
    }
    this.log(
      'The prod preview applied nothing, and its hosted zone and state bucket are removed.',
    );
  }

  /**
   * The documents of a preview folder.
   * @param folder The folder.
   * @returns Label and document of each.
   */
  static previews(
    folder: string,
  ): [
    string,
    { changes?: PlanChange[]; unplanned?: boolean; waitsFor?: string },
  ][] {
    return readdirSync(folder)
      .filter((file) => file.endsWith(StagingRehearsal.CHANGES))
      .sort()
      .map((file) => [
        file.slice(0, -StagingRehearsal.CHANGES.length),
        JSON.parse(readFileSync(join(folder, file), 'utf8')),
      ]);
  }
}
