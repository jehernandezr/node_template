import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { ArtifactSmoke, SmokeEnvironment } from './artifact-smoke.ts';
import { DeployActions, ProviderLogCalls } from '../scripts/aws-actions.ts';
import {
  EmulatorCertificates,
  EmulatorCoverage,
  EmulatorEndpoints,
  EmulatorStack,
  EmulatorTerraform,
  EmulatorTlsProbe,
} from './emulator.ts';
import type {
  CommandOptions,
  CommandResult,
  CommandRunner,
} from '../scripts/command-runner.ts';
import type { Sleeper } from './artifact-smoke.ts';

/** One output of `terraform output -json`. */
type Output<T> = { value: T };

/** A one-off task output of a service-base stack. */
export type TaskOutput = {
  cluster_arn: string;
  environment?: Record<string, string>;
  secrets?: Record<string, string>;
  [field: string]: unknown;
};

/** A component of a service-base stack, as its `components` output lists it. */
export type BaseComponent = {
  runtime: string;
  queue?: string | null;
  environment?: Record<string, string>;
};

/** The `db` output of the data stack. */
export type DatabaseEndpoints = {
  proxy_endpoint: string;
  reader_endpoints: string[];
  instance_endpoint?: string;
};

/** The outputs of the stacks that the rehearsal reads, by output name; each stack holds only some of them. */
export type StackOutputs = {
  api_runtime: Output<string>;
  artifacts_bucket: Output<string>;
  components: Output<Record<string, BaseComponent>>;
  db: Output<DatabaseEndpoints>;
  dlq_arns: Output<Record<string, string>>;
  ecr_repository_prefix: Output<string>;
  ecs_services: Output<Record<string, { name: string }>>;
  emulator_db_bootstrap: Output<{
    users: { name: string; secret_arn?: string }[];
    [field: string]: unknown;
  }>;
  fargate_environment: Output<Record<string, string>>;
  fargate_secrets: Output<Record<string, string>>;
  lambda_environment: Output<Record<string, string>>;
  lambda_functions: Output<Record<string, { name: string }>>;
  migrate_task: Output<TaskOutput>;
  queue_names: Output<Record<string, string>>;
  seed_task: Output<TaskOutput | null>;
  service_databases: Output<
    Record<string, { catalog: string; shards: string[] }>
  >;
  signing_keys_task: Output<TaskOutput | null>;
  smoke_email_domain: Output<string | null>;
};

/** The content of runtime.json, without the reasons that only document it. */
export type RuntimeSettings = {
  accounts: Record<string, string>;
  environment: Record<string, string>;
  removed: string[];
  hosts: { proxy_endpoint: string; reader_endpoints: string; otlp: string };
  terraform: Record<string, Record<string, Record<string, string>>>;
  latticeProbe: {
    service: string;
    kept: string[];
    environment: Record<string, string>;
    reasons: Record<string, string>;
  };
  lambdaConsumer?: {
    service: string;
    queue: string;
    handled: string;
    tfvars: Record<string, Record<string, string>>;
    reasons: Record<string, string>;
  };
  pipeline: Record<string, { command?: string; reason: string }>;
  registry: { image: string; port: string; reason: string };
  reasons: Record<string, string>;
};

/** A worker container of a service: its name, its service and its plain variables. */
export type WorkerProcess = {
  name: string;
  service: string;
  environment: Record<string, string>;
};

/** The result of a run of TerraformPluginRetry. */
export type RetriedResult = CommandResult & {
  attempts: number;
  pluginTimeout: boolean;
};

/**
 * Sets top-level attributes of a `.tfvars` file: an attribute already there is replaced whole, its object or list
 * value included, and one that is not is appended. The simulated deploy uses it on its copy of the environment values,
 * never on the repository.
 */
export class TfvarsOverride {
  static ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*/gm;
  static OPENERS: Record<string, string> = { '{': '}', '[': ']' };

  /**
   * The text with each attribute set to its value.
   * @param text Content of the `.tfvars` file.
   * @param values Attribute name to its HCL value.
   * @returns The new content.
   */
  static apply(text: string, values: Record<string, string>): string {
    return Object.entries(values).reduce(
      (current, [name, value]) => TfvarsOverride.set(current, name, value),
      text,
    );
  }

  /**
   * The text with one attribute set.
   * @param text Content of the `.tfvars` file.
   * @param name Attribute name.
   * @param value Its HCL value.
   * @returns The new content.
   */
  static set(text: string, name: string, value: string): string {
    const assignment = [...text.matchAll(TfvarsOverride.ASSIGNMENT)].find(
      (match) => match[1] === name,
    );
    if (assignment === undefined) {
      return `${text.replace(/\n*$/, '\n')}\n${name} = ${value}\n`;
    }
    const start = assignment.index;
    const valueStart = start + assignment[0].length;
    const end = TfvarsOverride.valueEnd(text, valueStart);
    return `${text.slice(0, start)}${name} = ${value}${text.slice(end)}`;
  }

  /**
   * Where the value that starts at an offset ends: after its closing bracket for an object or a list, at the end of
   * the line otherwise. Brackets inside strings do not count.
   * @param text Content of the `.tfvars` file.
   * @param from Offset of the first character of the value.
   * @returns Offset just after the value.
   * @throws Error when a bracket is never closed.
   */
  static valueEnd(text: string, from: number): number {
    if (TfvarsOverride.OPENERS[text[from]] === undefined) {
      const newline = text.indexOf('\n', from);
      return newline === -1 ? text.length : newline;
    }
    let depth = 0;
    let quoted = false;
    for (let index = from; index < text.length; index += 1) {
      const char = text[index];
      if (quoted) {
        if (char === '\\') index += 1;
        else if (char === '"') quoted = false;
      } else if (char === '"') {
        quoted = true;
      } else if (TfvarsOverride.OPENERS[char] !== undefined) {
        depth += 1;
      } else if (char === '}' || char === ']') {
        depth -= 1;
        if (depth === 0) return index + 1;
      }
    }
    throw new Error('an attribute of the tfvars file never closes its value');
  }
}

/**
 * How each service runs on the emulator: the service-base outputs of the `dev` environment, with the settings of
 * `backend/infra/emulator/runtime.json`. The database endpoints the data stack outputs become the PostgreSQL primary
 * and replica of the emulator, the OTLP endpoint becomes its OpenObserve, and the AWS SDK and the internal calls go to
 * the emulator network; the roles, the IAM database authentication and the secrets stay as deployed. A secret is read
 * from the emulator that holds it, as ECS reads `valueFrom`.
 */
export class EmulatorRuntimeEnvironment {
  endpoints: EmulatorEndpoints;
  accountId: string;
  internalSecret: string;
  services: string[];
  database: DatabaseEndpoints;
  settings: RuntimeSettings;

  static FILE = 'backend/infra/emulator/runtime.json';
  static SECRET_ARN =
    /^(arn:[^:]+:secretsmanager:[^:]+:[^:]+:secret:[^:]+)(?::([^:]*):([^:]*):([^:]*))?$/;
  static LAMBDA_RESERVED = [
    'AWS_REGION',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
  ];

  /**
   * @param options The repository, the endpoints, the HMAC secret of the internal calls, the
   *   services of the deploy, the `db` output of the data stack and the emulated account, the default one by default.
   */
  constructor(options: {
    root: string;
    endpoints: EmulatorEndpoints;
    internalSecret: string;
    services: string[];
    database: DatabaseEndpoints;
    accountId?: string;
  }) {
    this.endpoints = options.endpoints;
    this.accountId = options.accountId ?? EmulatorEndpoints.CREDENTIAL;
    this.internalSecret = options.internalSecret;
    this.services = options.services;
    this.database = options.database;
    this.settings = EmulatorRuntimeEnvironment.read(options.root);
  }

  /**
   * Reads the runtime settings of the simulated deploy.
   * @param root Repository root.
   * @returns The content of runtime.json.
   */
  static read(root: string): RuntimeSettings {
    return JSON.parse(
      readFileSync(join(root, EmulatorRuntimeEnvironment.FILE), 'utf8'),
    );
  }

  /**
   * The secret id and JSON key of an ECS `valueFrom`.
   * @param valueFrom A Secrets Manager ARN, optionally followed by `:<json key>:<stage>:<version>`.
   * @returns The parts.
   * @throws Error when it is not a Secrets Manager ARN.
   */
  static secretReference(valueFrom: string): {
    secretId: string;
    key: string | undefined;
  } {
    const match = EmulatorRuntimeEnvironment.SECRET_ARN.exec(valueFrom);
    if (match === null) {
      throw new Error(`${valueFrom} is not a Secrets Manager reference`);
    }
    return { secretId: match[1], key: match[2] === '' ? undefined : match[2] };
  }

  /**
   * The value of a secret reference, from the secret string the emulator returned.
   * @param secretString The `SecretString` of the secret.
   * @param key The JSON key of the reference, if any.
   * @returns The value.
   */
  static secretValue(secretString: string, key: string | undefined): string {
    if (key === undefined) return secretString;
    const value = JSON.parse(secretString)[key];
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  /**
   * The variables of one service process on the emulator network.
   * @param service App name.
   * @param environment Plain variables from the service-base outputs.
   * @param secrets Resolved secret variables from the service-base outputs.
   * @returns Every variable, with the emulator settings last.
   */
  forService(
    service: string,
    environment: Record<string, string>,
    secrets?: Record<string, string>,
  ): Record<string, string> {
    const values: Record<string, string> = {
      ...environment,
      ...secrets,
      ...this.endpoints.sdkEnvironment(
        (emulator) => this.endpoints.networkUrl(emulator),
        this.accountId,
      ),
      ...this.settings.environment,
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
    if (values.DB_INSTANCES !== undefined) {
      values.DB_INSTANCES = this.instances(values.DB_INSTANCES);
    }
    if (values.OTEL_EXPORTER_OTLP_ENDPOINT !== undefined) {
      values.OTEL_EXPORTER_OTLP_ENDPOINT = this.otlp(
        values.OTEL_EXPORTER_OTLP_ENDPOINT,
      );
    }
    for (const name of this.settings.removed) delete values[name];
    delete values.AWS_ENDPOINT_URL;
    return values;
  }

  /**
   * The variables of the Lattice probe: those of a process of its service, with the deployed internal call settings
   * that runtime.json names in `latticeProbe.kept` and its own `latticeProbe.environment`.
   * @param environment Plain variables from the service-base outputs.
   * @param secrets Resolved secret variables from the service-base outputs.
   * @returns Every variable.
   */
  forLatticeProbe(
    environment: Record<string, string>,
    secrets: Record<string, string>,
  ): Record<string, string> {
    const probe = this.settings.latticeProbe;
    const kept = Object.fromEntries(
      probe.kept.map((name) => {
        if (environment[name] === undefined) {
          throw new Error(
            `the service-base of ${probe.service} outputs no ${name} for the Lattice probe`,
          );
        }
        return [name, environment[name]];
      }),
    );
    return {
      ...this.forService(probe.service, environment, secrets),
      ...kept,
      ...probe.environment,
    };
  }

  /**
   * The variables of the Lambda functions of a service: those of its processes, without the names Lambda reserves.
   * @param service App name.
   * @param environment The `lambda_environment` output of its service-base.
   * @returns The variables the service stack merges into every function.
   */
  forLambda(
    service: string,
    environment: Record<string, string>,
  ): Record<string, string> {
    const values = this.forService(service, environment, {});
    for (const name of EmulatorRuntimeEnvironment.LAMBDA_RESERVED) {
      delete values[name];
    }
    return values;
  }

  /**
   * `DB_INSTANCES` with each endpoint of the data stack replaced by the emulator container that stands for it.
   * @param json The `DB_INSTANCES` of the service-base outputs.
   * @returns The same instances on the emulator network.
   * @throws Error when an endpoint is not one the data stack outputs.
   */
  instances(json: string): string {
    const { hosts } = this.settings;
    const containers = new Map<string, string>([
      [this.database.proxy_endpoint, hosts.proxy_endpoint],
      ...(this.database.instance_endpoint === undefined
        ? []
        : [[this.database.instance_endpoint, hosts.proxy_endpoint] as const]),
      ...this.database.reader_endpoints.map(
        (host) => [host, hosts.reader_endpoints] as const,
      ),
    ]);
    const container = (endpoint: {
      host: string;
      [field: string]: unknown;
    }): { host: string; [field: string]: unknown } => {
      const host = containers.get(endpoint.host);
      if (host === undefined) {
        throw new Error(
          `DB_INSTANCES names ${endpoint.host}, which the data stack does not output`,
        );
      }
      return { ...endpoint, host };
    };
    return JSON.stringify(
      Object.fromEntries(
        Object.entries(
          JSON.parse(json) as Record<
            string,
            {
              primary: { host: string };
              replicas?: { host: string }[];
              [field: string]: unknown;
            }
          >,
        ).map(([name, instance]) => [
          name,
          {
            ...instance,
            primary: container(instance.primary),
            replicas: (instance.replicas ?? []).map(container),
          },
        ]),
      ),
    );
  }

  /**
   * The OTLP endpoint of OpenObserve on the emulator network, with the path, and so the organization, of the output.
   * @param url The `OTEL_EXPORTER_OTLP_ENDPOINT` of the service-base outputs.
   * @returns The endpoint.
   */
  otlp(url: string): string {
    return `${this.settings.hosts.otlp}${new URL(url).pathname}`;
  }

  /**
   * The variables in `--env-file` format.
   * @param values Variables by name.
   * @returns One `NAME=value` per line.
   */
  static envFile(values: Record<string, string>): string {
    return `${Object.entries(values)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, value]) => `${name}=${String(value).replace(/\n/g, '\\n')}`)
      .join('\n')}\n`;
  }
}

/**
 * Runs a pipeline script again when Terraform could not start a provider plugin in time, which a loaded host causes
 * and the stacks do not: the run is repeated, logged, up to a bound, and any other failure ends at once.
 */
export class TerraformPluginRetry {
  runner: CommandRunner;
  log: (line: string) => void;
  transcript: string;
  attempts: number;

  static MESSAGE = 'timeout while waiting for plugin to start';
  static ATTEMPTS = 3;

  /**
   * @param options The runner, the log, the private file that receives the error
   *   output of each run while it is read, and the most runs of one command, three by default.
   */
  constructor(options: {
    runner: CommandRunner;
    log: (line: string) => void;
    transcript: string;
    attempts?: number;
  }) {
    this.runner = options.runner;
    this.log = options.log;
    this.transcript = options.transcript;
    this.attempts = options.attempts ?? TerraformPluginRetry.ATTEMPTS;
  }

  /**
   * Runs a command, and again while it fails with the plugin timeout, until it passes, fails otherwise or reaches the
   * bound.
   * @param label The command as the log names it.
   * @param command Executable.
   * @param args Arguments.
   * @param options Options of the runner.
   * @param policy `passedToo`, whether a run that exits 0 also runs again when its output holds the plugin
   *   timeout, and `beforeRetry`, what runs before each new run.
   * @returns The
   *   result of the last run, how many runs there were and whether the last one met the plugin timeout.
   */
  run(
    label: string,
    command: string,
    args: string[],
    options: CommandOptions,
    policy: { passedToo?: boolean; beforeRetry?: () => void } = {},
  ): RetriedResult {
    for (let attempt = 1; ; attempt += 1) {
      const result = this.runner.run(command, args, {
        ...options,
        transcript: this.transcript,
      });
      const pluginTimeout = this.timedOut(result, policy.passedToo === true);
      if (!pluginTimeout || attempt >= this.attempts) {
        return { ...result, attempts: attempt, pluginTimeout };
      }
      this.log(
        `${label} failed with "${TerraformPluginRetry.MESSAGE}" (run ${attempt} of ${this.attempts}); running it again.`,
      );
      policy.beforeRetry?.();
    }
  }

  /**
   * Whether a run met the plugin timeout, read from its output and its transcript, which is removed.
   * @param result The result of the run: `status`, `stdout` and `stderr`.
   * @param passedToo Whether a run that exits 0 counts as well.
   * @returns Whether it met the plugin timeout.
   */
  timedOut(result: CommandResult, passedToo: boolean = false): boolean {
    const transcript = existsSync(this.transcript)
      ? readFileSync(this.transcript, 'utf8')
      : '';
    rmSync(this.transcript, { force: true });
    return (
      (passedToo || result.status !== 0) &&
      `${result.stdout}${result.stderr}${transcript}`.includes(
        TerraformPluginRetry.MESSAGE,
      )
    );
  }

  /**
   * The error of a failed run, or of a passing run that met the plugin timeout on every run.
   * @param label The command as the log names it.
   * @param result The result of {@link run}: `status`, `attempts` and `pluginTimeout`.
   * @returns The message.
   */
  static failure(label: string, result: RetriedResult): string {
    const outcome = result.status === 0 ? 'passed' : `exited ${result.status}`;
    const cause = result.pluginTimeout
      ? `: Terraform failed with "${TerraformPluginRetry.MESSAGE}" on all ${result.attempts} runs`
      : '';
    return `${label} ${outcome}${cause}`;
  }
}

/**
 * The simulated deploy of the `dev` environment on the full profile of the emulator stack, in the order of ADR 0043:
 * every Terraform stack applied with the pipeline's own `deploy-aws.sh` against the emulator, with the database
 * bootstrap handler run right after the data stack, then the five services on the emulator data plane, configured
 * from their service-base outputs, with the signing-keys, migrate and seed one-off containers. The containers stand
 * for the Fargate tasks and LocalStack runs the Lambda functions from the package of the same image. After a second
 * plan that must change nothing, the deploy-smoke suite runs through a gateway that routes like the edge, the
 * PostgreSQL primary, its replica and the Valkey cluster must refuse a connection without TLS, and spans must reach
 * OpenObserve. The services reach the data stores over TLS and trust the emulator CA, which every container mounts. Then a rollback rehearsal (a newer image, then the previous digest again) and a restore
 * drill (dump, drop and restore every service database), each followed by the suite, and the destroy of every stack.
 * It never reaches AWS: the AWS variables point at the emulator, and no profile or shared credentials file is read.
 * It removes its containers, the images it built and, unless kept, the emulator project with its volumes, even on
 * failure.
 */
export class SimulatedDeploy {
  root: string;
  environment: string;
  rehearsal:
    { run: (deploy: SimulatedDeploy) => void; cleanUp: () => void } | undefined;
  stack: EmulatorStack;
  terraform: Pick<EmulatorTerraform, 'prepare' | 'undeletableTypes'>;
  endpoints: EmulatorEndpoints;
  runner: CommandRunner;
  sleeper: Sleeper;
  log: (line: string) => void;
  workDir: string;
  build: boolean;
  keep: boolean;
  gatewayPort: string;
  tfRoot: string;
  planDir: string;
  envDir: string;
  services: string[];
  built: string[];
  applied: string[][];
  workers: Map<string, WorkerProcess>;
  internalSecret: string;
  settings: RuntimeSettings;
  accountId: string;
  recorded: Record<string, Record<string, string[]>>;
  actionLog: string;
  actionsFile: string;
  env: NodeJS.ProcessEnv;
  functionUrls: Record<string, string>;
  servicesDatabases: StackOutputs['service_databases']['value'] | undefined;
  runtimeEnvironment: EmulatorRuntimeEnvironment | undefined;
  openObserve:
    | { email: string; password: string; organization: string | undefined }
    | undefined;
  artifactsBucket: string | undefined;
  published: Set<string> | undefined;
  retry: TerraformPluginRetry;

  static ENVIRONMENT = 'dev';
  static ACCOUNTS = 'accounts' as const;
  static RELEASE = 'release';
  static NEXT = 'next';
  static LABEL = 'nt-emulator.deploy';
  static PREFIX = 'nt-emulator';
  static GATEWAY_IMAGE =
    'nginx:1.31.8-alpine@sha256:fed7e14be83cbd2661a75cdc5b872d936cf155d46c327084d30b8df19ae88d72';
  static GATEWAY_CONFIG = 'backend/infra/local/smoke-gateway.conf';
  static MAILBOX = 'moto-ses';
  static MAIL_SERVICE = 'sesv2';
  static DEPLOY_AWS = 'backend/infra/scripts/deploy-aws.sh';
  static PLAN_CHANGES = 'backend/infra/scripts/plan-changes-cli.ts';
  static DB_BOOTSTRAP = 'backend/infra/rehearsal/emulator_db_bootstrap.py';
  static INFRA_DIR = 'backend/infra';
  static BOOTSTRAP_MOUNT = '/infra';
  static BOOTSTRAP_REQUEST = '/run/db-bootstrap.json';
  static PYTHON_IMAGE =
    'public.ecr.aws/lambda/python:3.13@sha256:5e8b82c63368950da6e471a9e2bda8c88b4a949059190cfafdd0036160f4b978';
  static LOADED_PREFIX = 'localhost/';
  static DATABASE_HOST = 'postgres';
  static DATABASE_PORT = '5432';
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
  static DATA_STACK = 'data';
  static LAMBDA = 'lambda';
  static FARGATE = 'fargate';
  static WORKER = 'worker';
  static WORKER_COMPONENT_PREFIX = 'worker-';
  static QUEUE_URL = 'QUEUE_URL';
  static WORKER_COMMAND = ['node', 'worker.mjs'];
  static API = 'api';
  static APP_DIR = '/app';
  static FUNCTION_URL_HOST = /^https?:\/\/([^/]+)\//;
  static READY_URL = 'http://127.0.0.1:3000/health/ready';
  static RUNTIME_MEMORY = '320m';
  static PROBE_ATTEMPTS = 90;
  static PROBE_DELAY_MS = 2_000;
  static LOG_LINES = '60';
  static SAVED_LOG_LINES = '400';
  static LOGS = 'logs';
  static PLUGIN_CACHE = 'terraform-plugin-cache';
  static NO_CHANGES = '0';
  static OPENOBSERVE = {
    service: 'openobserve',
    container: 'nt-emulator-openobserve',
    volume: 'nt-emulator-openobserve',
  };
  static OTLP_HEADERS = 'OTEL_EXPORTER_OTLP_HEADERS';
  static TRACES = 'traces';
  static FORGED_IDENTITY =
    'Principal=arn:aws:iam::000000000000:role/node-template-dev-identity-api; Type=AWS_IAM';
  static FORGED_CALL_PATH = '/internal/operations/tasks.tasks.list-changes.v1';
  static UNAUTHENTICATED = '401';
  static NOT_ROUTED = '404';
  static LATTICE_PROBE_SUFFIX = '-lattice';
  static LATTICE_PORT = 3001;
  static HANDLED = /^(2\d\d|400|409|422)$/;
  static GATEWAY_PORT = 8080;
  static LAMBDA_ENVIRONMENT_TIMEOUT =
    /^\s*LAMBDA_RUNTIME_ENVIRONMENT_TIMEOUT:\s*'(\d+)'/m;
  static LAMBDA_API_TIMEOUT_SECONDS = 30;

  /**
   * @param options
   *   What to run, where and how; the stack runs the full profile. `actionsFile` receives the recorded AWS calls,
   *   deploy-actions.json of the repository by default. `environment` names the values and the emulated account of
   *   `accounts` in runtime.json, `dev` by default. `rehearsal` runs after the restore drill and before the destroy of
   *   the stacks of `dev`, and cleans up with it. `internalSecret` is the HMAC secret of the internal calls, which
   *   every process of an environment shares; a new one by default.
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
    build: boolean;
    keep: boolean;
    gatewayPort: string;
    actionsFile?: string;
    environment?: string;
    internalSecret?: string;
    rehearsal?: { run: (deploy: SimulatedDeploy) => void; cleanUp: () => void };
  }) {
    this.root = options.root;
    this.environment = options.environment ?? SimulatedDeploy.ENVIRONMENT;
    this.rehearsal = options.rehearsal;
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
    this.tfRoot = join(this.workDir, EmulatorTerraform.SOURCE);
    this.planDir = join(this.workDir, 'plans', this.environment);
    this.envDir = join(this.workDir, 'env');
    this.services = readdirSync(
      join(
        this.root,
        'backend/infra/terraform/environments',
        this.environment,
        'services',
      ),
    ).sort();
    this.built = [];
    this.applied = [];
    this.functionUrls = {};
    this.workers = new Map();
    this.internalSecret = options.internalSecret ?? SmokeEnvironment.secret();
    this.settings = EmulatorRuntimeEnvironment.read(this.root);
    this.accountId = this.settings[SimulatedDeploy.ACCOUNTS][this.environment];
    if (this.accountId === undefined) {
      throw new Error(
        `${EmulatorRuntimeEnvironment.FILE} has no emulated account for ${this.environment}`,
      );
    }
    this.recorded = {};
    this.actionLog = join(this.workDir, 'actions', 'terraform.log');
    this.actionsFile =
      options.actionsFile ?? join(this.root, DeployActions.FILE);
    this.env = {
      ...SimulatedDeploy.emulatorOnly(
        options.env,
        this.stack.ports(),
        this.endpoints,
        { environment: this.environment, accountId: this.accountId },
      ),
      TF_PLUGIN_CACHE_DIR:
        options.env.TF_PLUGIN_CACHE_DIR ??
        join(this.workDir, SimulatedDeploy.PLUGIN_CACHE),
    };
    this.retry = new TerraformPluginRetry({
      runner: this.runner,
      log: this.log,
      transcript: join(
        this.workDir,
        'actions',
        `${this.environment}.transcript.log`,
      ),
    });
  }

  /**
   * The environment of every command: the caller's, without any AWS profile, session or credentials file, with test
   * credentials and the SDK endpoints of the host, and LocalStack as the endpoint of any other service, so nothing it
   * runs, the AWS CLI of the pipeline scripts included, can reach an AWS account.
   * @param env The caller's environment.
   * @param ports Published emulator ports.
   * @param endpoints The endpoints.
   * @param account The environment (`environment`) and its emulated account (`accountId`); `dev` in the
   *   default account by default.
   * @returns The environment.
   */
  static emulatorOnly(
    env: NodeJS.ProcessEnv,
    ports: Record<string, string>,
    endpoints: EmulatorEndpoints,
    account: { environment: string; accountId: string } = {
      environment: SimulatedDeploy.ENVIRONMENT,
      accountId: EmulatorEndpoints.CREDENTIAL,
    },
  ): NodeJS.ProcessEnv {
    const kept = Object.fromEntries(
      Object.entries(env).filter(([name]) => !name.startsWith('AWS_')),
    );
    return {
      ...kept,
      ...endpoints.sdkEnvironment(
        (emulator) => endpoints.hostUrl(emulator, ports),
        account.accountId,
      ),
      AWS_ENDPOINT_URL: endpoints.hostUrl(endpoints.emulatorOf('sts'), ports),
      AWS_REGION: 'us-east-1',
      AWS_CONFIG_FILE: '/dev/null',
      AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
      AWS_EC2_METADATA_DISABLED: 'true',
      ENV: account.environment,
      AUTO_APPROVE: '1',
      TF_IN_AUTOMATION: '1',
    };
  }

  /**
   * Runs the whole simulated deploy and cleans up whatever it started.
   * @returns 0 when every step passed, 1 otherwise.
   */
  run(): number {
    try {
      if (!this.stack.isFull()) {
        throw new Error('the simulated deploy runs on the full profile');
      }
      this.stack.up();
      this.terraform.prepare(this.workDir);
      this.overrideValues();
      this.env = { ...this.env, TF_ROOT: this.tfRoot, PLAN_DIR: this.planDir };
      this.createStateBucket();
      this.buildImages();
      this.applyAll(SimulatedDeploy.RELEASE);
      this.expectEmulatedTypesApplied();
      this.startServices(SimulatedDeploy.RELEASE);
      this.seed(SimulatedDeploy.RELEASE);
      this.expectNoChanges();
      this.runSuite('first deploy');
      this.expectLambdaConsumerHandled();
      this.expectForgedIdentityRefused();
      this.expectPlainConnectionsRefused();
      this.expectTraces();
      this.rollBack();
      this.restoreDrill();
      this.rehearsal?.run(this);
      this.destroyAll();
      this.writeRecordedActions(true);
      this.log(
        'The simulated deploy passed: apply, no-op plan, smoke, Lambda consumer, TLS probe, traces, rollback, restore drill and destroy.',
      );
      if (this.rehearsal !== undefined) {
        this.log(
          'The staging rehearsal passed: promotion by digest, deploy, no-op plan, smoke, rollback, roll forward, restore drill, prod preview and the destroy of the three accounts.',
        );
      }
      return 0;
    } catch (error) {
      this.log(`Simulated deploy failed: ${(error as Error).message}`);
      this.saveLogs();
      this.writeRecordedActions(false);
      return 1;
    } finally {
      this.cleanUp();
    }
  }

  /**
   * Sets, in the copy of the values of this environment, what runtime.json changes for it: the `terraform` values of
   * the environment and, in `dev`, the Lambda consumer, since dev declares none and one queue of one service moves
   * from its worker to a consumer.
   * @throws Error when a values file of the override does not exist.
   */
  overrideValues() {
    const tfvars = [
      ...Object.entries(this.settings.terraform[this.environment] ?? {}),
      ...(this.environment === SimulatedDeploy.ENVIRONMENT
        ? Object.entries(this.settings.lambdaConsumer?.tfvars ?? {})
        : []),
    ];
    for (const [values, attributes] of tfvars) {
      const file = join(
        this.tfRoot,
        'environments',
        this.environment,
        values,
        'terraform.tfvars',
      );
      if (!existsSync(file)) {
        throw new Error(
          `runtime.json overrides ${values}, which has no terraform.tfvars`,
        );
      }
      writeFileSync(
        file,
        TfvarsOverride.apply(
          readFileSync(file, 'utf8'),
          attributes as Record<string, string>,
        ),
      );
    }
  }

  /**
   * Requires every resource type coverage.json marks `emulated` in the state of at least one applied stack, so a type
   * is not marked as served at run time while no stack applies it.
   * @throws Error naming the emulated types no applied stack holds.
   */
  expectEmulatedTypesApplied() {
    const applied = new Set(
      this.applied.flatMap((args) => {
        const code = this.init(args[0], SimulatedDeploy.valuesOf(args));
        return this.capture('terraform', [`-chdir=${code}`, 'state', 'list'])
          .split('\n')
          .map((address) => SimulatedDeploy.typeOf(address.trim()))
          .filter((type) => type !== undefined);
      }),
    ) as Set<string>;
    const missing = new EmulatorCoverage(this.root).emulatedMissingFrom(
      applied,
    );
    if (missing.length > 0) {
      throw new Error(
        `coverage.json marks ${missing.join(', ')} emulated, but no applied stack holds one`,
      );
    }
    this.log(
      `Every emulated type is in an applied state (${applied.size} types).`,
    );
  }

  /**
   * Requires that the Lambda consumer of runtime.json handled what its queue received: the handler wrote its rows in
   * the shards of its service, nothing is left in the queue and its dead-letter queue is empty. Every worker container
   * of the service polls only the queue of its own `QUEUE_URL`, none of them that one, so only the function, through
   * its event source mapping, could have handled the messages.
   * @throws Error when a worker container could poll the queue, the handler wrote nothing, a message stays or one was
   *   dead-lettered.
   */
  expectLambdaConsumerHandled() {
    const consumer = this.settings.lambdaConsumer;
    if (consumer === undefined) return;
    const messaging = this.outputs('messaging', 'messaging');
    const queue = messaging.queue_names.value[consumer.queue];
    const pollers = [...this.workers]
      .filter(([, worker]) => worker.service === consumer.service)
      .filter(([, worker]) => {
        const url = worker.environment[SimulatedDeploy.QUEUE_URL] ?? '';
        return url === '' || url.endsWith(`/${queue}`);
      })
      .map(([name]) => name);
    if (pollers.length > 0) {
      throw new Error(
        `${pollers.join(', ')} could poll ${consumer.queue}, so its handling would not prove the Lambda consumer ran`,
      );
    }
    const deadLetter = messaging.dlq_arns.value[consumer.queue]
      .split(':')
      .at(-1)!;
    const { shards } = this.placement(consumer.service);
    this.until(
      `the Lambda consumer of ${consumer.queue}`,
      'localstack',
      () =>
        this.messagesIn(queue) === 0 &&
        shards.some(
          (shard) => Number(this.psqlValue(shard, consumer.handled)) > 0,
        ),
    );
    const dead = this.messagesIn(deadLetter);
    if (dead !== 0) {
      throw new Error(
        `the Lambda consumer of ${consumer.queue} dead-lettered ${dead} messages`,
      );
    }
    this.log(`The Lambda consumer of ${consumer.queue} handled its messages.`);
  }

  /**
   * The messages a queue still holds, visible or in flight.
   * @param name Queue name.
   * @returns Their count.
   */
  messagesIn(name: string): number {
    const sqs =
      this.endpoints.emulators[this.endpoints.emulatorOf('sqs')].service;
    const url = this.stack
      .compose([
        ...this.awslocal(sqs),
        'sqs',
        'get-queue-url',
        '--queue-name',
        name,
        '--query',
        'QueueUrl',
        '--output',
        'text',
      ])
      .trim();
    const counts = JSON.parse(
      this.stack.compose([
        ...this.awslocal(sqs),
        'sqs',
        'get-queue-attributes',
        '--queue-url',
        url,
        '--attribute-names',
        'ApproximateNumberOfMessages',
        'ApproximateNumberOfMessagesNotVisible',
        '--query',
        'Attributes',
        '--output',
        'json',
      ]),
    );
    return Object.values(counts as Record<string, string>).reduce(
      (sum, value) => sum + Number(value),
      0,
    );
  }

  /** Creates the state bucket that the backend files of the environment name, on the emulator, unless a kept run left it. */
  createStateBucket() {
    const bucket = this.backendValue('global/backend.tfvars', 'bucket');
    if (
      !this.stack.probe([
        ...this.awslocal('localstack'),
        's3api',
        'head-bucket',
        '--bucket',
        bucket,
      ])
    ) {
      this.stack.compose([
        ...this.awslocal('localstack'),
        's3',
        'mb',
        `s3://${bucket}`,
      ]);
    }
  }

  /** Builds each service image, unless they were loaded already, and a newer image of each. */
  buildImages() {
    if (!this.build) {
      this.findLoadedImages();
    }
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
   * Finds the release image of each service that was loaded instead of built. `docker load` of an image saved by
   * Podman names it `localhost/nt-emulator/<service>:release`; that image gets the name the deploy uses, and the tag
   * goes with the cleanup.
   * @throws Error naming each service whose release image is under neither name.
   */
  findLoadedImages() {
    const missing = [];
    for (const service of this.services) {
      const image = this.image(service, SimulatedDeploy.RELEASE);
      if (this.probe(['image', 'inspect', image])) continue;
      const loaded = `${SimulatedDeploy.LOADED_PREFIX}${image}`;
      if (this.probe(['image', 'inspect', loaded])) {
        this.engine(['tag', loaded, image]);
        this.built.push(image);
      } else {
        missing.push(image);
      }
    }
    if (missing.length > 0) {
      throw new Error(
        `--no-build needs the release images, loaded as <name> or localhost/<name>: ${missing.join(', ')}`,
      );
    }
  }

  /**
   * Plans and applies every stack in the pipeline order, the database bootstrap right after the data stack, and each
   * service with the image of a release, by digest: its service-base, then its signing-keys task while the key
   * container is empty, its migrate task, and its service.
   * @param release `release` or `next`.
   */
  applyAll(release: string) {
    for (const stack of SimulatedDeploy.SHARED_STACKS) {
      this.planAndApply([stack], stack);
      if (stack === SimulatedDeploy.DATA_STACK) {
        this.bootstrapDatabases();
        this.expectReplica();
      }
    }
    for (const service of this.services) {
      this.planAndApply(['service-base', service], `services/${service}/base`);
      this.runTasks(service, release);
      this.applyService(service, release);
    }
  }

  /**
   * Runs the bootstrap handler of the data stack against the emulator primary, with the input the bootstrap
   * invocation would send and the passwords of the service secrets the data stack wrote: roles, memberships,
   * databases, extensions and grants. It runs in the Lambda Python image of the handler's runtime on the emulator
   * network, so the host needs no Python of its own.
   */
  bootstrapDatabases() {
    const event = this.outputs(
      SimulatedDeploy.DATA_STACK,
      SimulatedDeploy.DATA_STACK,
    ).emulator_db_bootstrap.value;
    const passwords = Object.fromEntries(
      event.users
        .filter((user) => user.secret_arn !== undefined)
        .map((user) => [
          user.name,
          EmulatorRuntimeEnvironment.secretValue(
            this.secret(user.secret_arn!)!,
            'password',
          ),
        ]),
    );
    mkdirSync(this.envDir, { recursive: true, mode: 0o700 });
    const request = join(this.envDir, 'db-bootstrap.json');
    writeFileSync(
      request,
      JSON.stringify({
        event,
        host: SimulatedDeploy.DATABASE_HOST,
        port: SimulatedDeploy.DATABASE_PORT,
        ca_file: EmulatorCertificates.containerCa(),
        master: {
          username: EmulatorStack.DATABASE_USER,
          password: this.stack.databasePassword(),
        },
        passwords,
      }),
      { mode: 0o600 },
    );
    try {
      const summary = this.engine([
        'run',
        '--rm',
        '--network',
        EmulatorStack.PROJECT,
        '--label',
        `${SimulatedDeploy.LABEL}=db-bootstrap`,
        ...this.memoryLimit(),
        ...this.caMount(),
        '-v',
        `${join(this.root, SimulatedDeploy.INFRA_DIR)}:${SimulatedDeploy.BOOTSTRAP_MOUNT}:ro`,
        '-v',
        `${request}:${SimulatedDeploy.BOOTSTRAP_REQUEST}:ro`,
        '--entrypoint',
        'python3',
        SimulatedDeploy.PYTHON_IMAGE,
        '-B',
        '-I',
        `${SimulatedDeploy.BOOTSTRAP_MOUNT}/${SimulatedDeploy.DB_BOOTSTRAP.slice(SimulatedDeploy.INFRA_DIR.length + 1)}`,
        SimulatedDeploy.BOOTSTRAP_REQUEST,
      ]);
      this.log(`== database bootstrap: ${summary.trim()}`);
    } finally {
      rmSync(request, { force: true });
    }
  }

  /** Waits until the replica streams from the primary and holds every database the bootstrap created. */
  expectReplica() {
    const databases = this.databases();
    this.until('the streaming replica', 'postgres-replica', () =>
      databases.every((database) =>
        this.stack.probe([
          'exec',
          '-T',
          'postgres-replica',
          'psql',
          '-U',
          EmulatorStack.DATABASE_USER,
          '-d',
          database,
          '-tAc',
          'SELECT 1',
        ]),
      ),
    );
    this.log(`The replica streams ${databases.length} databases.`);
  }

  /**
   * Every database of the services, as the data stack places them.
   * @returns Catalogs and shards.
   */
  databases(): string[] {
    return this.services.flatMap((service) => {
      const { catalog, shards } = this.placement(service);
      return [catalog, ...shards];
    });
  }

  /**
   * The catalog and shards of a service, from the `service_databases` output of the data stack.
   * @param service App name.
   * @returns Its databases.
   */
  placement(service: string): { catalog: string; shards: string[] } {
    this.servicesDatabases ??= this.outputs(
      SimulatedDeploy.DATA_STACK,
      SimulatedDeploy.DATA_STACK,
    ).service_databases.value;
    return this.servicesDatabases![service];
  }

  /**
   * Runs the one-off tasks of a service before its service stack: signing keys when its service-base defines the
   * task and the key container holds none, then its migrate task, which migrates the catalog, registers the shards its
   * service-base declares and migrates them, as the pipeline runs it.
   * @param service App name.
   * @param release `release` or `next`.
   */
  runTasks(service: string, release: string) {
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
  }

  /**
   * Whether a secret has no value yet.
   * @param secretId Secret ARN.
   * @returns True when it has no value or no id is given.
   */
  secretIsEmpty(secretId: string | undefined): boolean {
    return secretId === undefined || this.secret(secretId) === undefined;
  }

  /**
   * Plans and applies the service stack of one service with the image of a release, then gives its Lambda API a
   * function URL for the gateway.
   * @param service App name.
   * @param release `release` or `next`.
   */
  applyService(service: string, release: string) {
    this.planAndApply(
      ['service', service],
      `services/${service}`,
      this.serviceVariables(service, release),
    );
    const outputs = this.outputs('service', `services/${service}`);
    if (outputs.api_runtime?.value === SimulatedDeploy.LAMBDA) {
      this.functionUrls[service] = this.functionUrl(
        outputs.lambda_functions.value[SimulatedDeploy.API].name,
      );
    }
  }

  /**
   * The host of the function URL of a Lambda function, created once. It stands for the API Gateway HTTP API in front
   * of the function, which LocalStack Community does not serve; both send the same payload.
   * @param name Function name.
   * @returns The host the gateway sends to LocalStack.
   */
  functionUrl(name: string): string {
    const existing = this.runner.run(
      this.stack.engine.name(),
      this.stack.composeArgs([
        ...this.awslocal('localstack'),
        'lambda',
        'get-function-url-config',
        '--function-name',
        name,
        '--query',
        'FunctionUrl',
        '--output',
        'text',
      ]),
      { cwd: this.root, env: this.stack.composeEnvironment() },
    );
    const url =
      existing.status === 0
        ? existing.stdout.trim()
        : this.stack
            .compose([
              ...this.awslocal('localstack'),
              'lambda',
              'create-function-url-config',
              '--function-name',
              name,
              '--auth-type',
              'NONE',
              '--query',
              'FunctionUrl',
              '--output',
              'text',
            ])
            .trim();
    const match = SimulatedDeploy.FUNCTION_URL_HOST.exec(url);
    if (match === null) throw new Error(`${name} has no function URL: ${url}`);
    return match[1];
  }

  /** Plans every stack again and fails when a plan changes anything. */
  expectNoChanges() {
    const labels: [string[], string][] = [
      ...SimulatedDeploy.SHARED_STACKS.map((stack): [string[], string] => [
        [stack],
        stack,
      ]),
      ...this.services.flatMap((service): [string[], string][] => [
        [['service-base', service], `services-${service}-base`],
        [['service', service], `services-${service}`],
      ]),
    ];
    for (const [args, label] of labels) {
      this.deployAws(['plan', ...args], this.variablesOf(args));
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
   * The extra variables of one stack, as the first apply passed them, with the release image for a service stack.
   * @param args Stack, and service for a service stack.
   * @returns The variables.
   */
  variablesOf(args: string[]): Record<string, string> {
    if (args[0] === 'service') {
      return this.serviceVariables(args[1], SimulatedDeploy.RELEASE);
    }
    return {};
  }

  /**
   * The service stack variables of a release: the image by digest, the Lambda package of that image and the emulator
   * settings of its Lambda functions, set and removed.
   * @param service App name.
   * @param release `release` or `next`.
   * @returns The variables.
   */
  serviceVariables(service: string, release: string): Record<string, string> {
    const base = this.outputs('service-base', `services/${service}/base`);
    return {
      TF_VAR_image: this.imageReference(service, release),
      TF_VAR_lambda_package: JSON.stringify(
        this.lambdaPackage(service, release),
      ),
      TF_VAR_emulator_lambda_environment: JSON.stringify(
        this.runtime().forLambda(service, base.lambda_environment?.value ?? {}),
      ),
      TF_VAR_emulator_lambda_removed: JSON.stringify(this.settings.removed),
    };
  }

  /**
   * Plans and applies one stack through `deploy-aws.sh`, from its saved plan.
   * @param args Stack, and service for a service stack.
   * @param values Values folder under environments/dev.
   * @param variables Extra variables of the stack.
   */
  planAndApply(
    args: string[],
    values: string,
    variables: Record<string, string> = {},
  ) {
    this.deployAws(['plan', ...args], variables);
    this.deployAws(['apply', ...args], variables);
    if (!this.applied.some((applied) => applied.join(' ') === args.join(' '))) {
      this.applied.push(args);
    }
    this.log(`applied ${values}`);
  }

  /** Destroys every applied stack in the reverse order, after it forgets what the emulator cannot delete. */
  destroyAll() {
    for (const args of [...this.applied].reverse()) {
      this.forgetUndeletable(args);
      this.deployAws(['destroy', ...args], this.variablesOf(args));
    }
    this.applied = [];
    this.log('Every stack was destroyed.');
  }

  /**
   * Removes from the state of one stack every resource of a type the emulator cannot delete (`drift.json`), so the
   * destroy goes through; the emulator drops them with its project.
   * @param args Stack, and service for a service stack.
   */
  forgetUndeletable(args: string[]) {
    const types = new Set<string | undefined>(
      this.terraform.undeletableTypes(),
    );
    const code = this.init(args[0], SimulatedDeploy.valuesOf(args));
    const forgotten = this.capture('terraform', [
      `-chdir=${code}`,
      'state',
      'list',
    ])
      .split('\n')
      .filter((address) => types.has(SimulatedDeploy.typeOf(address)));
    if (forgotten.length > 0) {
      this.must('terraform', [`-chdir=${code}`, 'state', 'rm', ...forgotten]);
    }
  }

  /**
   * The resource type of a state address.
   * @param address Such as `module.api[0].aws_vpclattice_service.this`.
   * @returns Its type, or nothing for a data source.
   */
  static typeOf(address: string): string | undefined {
    const parts = address.replace(/\[[^\]]*\]/g, '').split('.');
    if (parts.at(-3) === 'data') return undefined;
    return parts.at(-2);
  }

  /**
   * The values folder of a stack under environments/dev.
   * @param args Stack, and service for a service stack.
   * @returns The folder.
   */
  static valuesOf(args: string[]): string {
    if (args[0] === 'service-base') return `services/${args[1]}/base`;
    if (args[0] === 'service') return `services/${args[1]}`;
    return args[0];
  }

  /**
   * Writes an env file for one process of a service: the plain variables and the secrets it references, resolved on
   * the emulator, with the emulator settings on top.
   * @param name File name without its extension.
   * @param service App name.
   * @param environment Plain variables.
   * @param secretRefs Variable name to `valueFrom`.
   * @returns Path of the file.
   */
  writeEnvironment(
    name: string,
    service: string,
    environment: Record<string, string> | undefined,
    secretRefs: Record<string, string> | undefined,
  ): string {
    return this.writeEnvFile(
      name,
      this.runtime().forService(
        service,
        environment ?? {},
        this.resolveSecrets(secretRefs),
      ),
    );
  }

  /**
   * The values of the secrets a process references, read on the emulator; a secret without a value yet is left out.
   * @param secretRefs Variable name to `valueFrom`.
   * @returns Variable name to value.
   */
  resolveSecrets(
    secretRefs: Record<string, string> | undefined,
  ): Record<string, string> {
    return Object.fromEntries(
      Object.entries(secretRefs ?? {}).flatMap(([variable, valueFrom]) => {
        const value = this.secret(valueFrom);
        return value === undefined ? [] : [[variable, value]];
      }),
    );
  }

  /**
   * Writes variables to an env file that only the owner reads.
   * @param name File name without its extension.
   * @param values Variables by name.
   * @returns Path of the file.
   */
  writeEnvFile(name: string, values: Record<string, string>): string {
    mkdirSync(this.envDir, { recursive: true, mode: 0o700 });
    const file = join(this.envDir, `${name}.env`);
    writeFileSync(file, EmulatorRuntimeEnvironment.envFile(values), {
      mode: 0o600,
    });
    return file;
  }

  /**
   * Writes the env file of the API container of a service from its service-base outputs.
   * @param service App name.
   * @returns The service-base outputs it read.
   */
  writeServiceEnvironment(service: string): StackOutputs {
    const outputs = this.outputs('service-base', `services/${service}/base`);
    this.writeEnvironment(
      service,
      service,
      outputs.fargate_environment?.value,
      outputs.fargate_secrets?.value,
    );
    return outputs;
  }

  /**
   * The worker containers of a service. When a queue of the service goes to a Lambda consumer, each Fargate worker
   * component runs as its own container with its own variables, so each polls only the queue of its `QUEUE_URL` and
   * none polls the queue of the consumer, as in AWS. Otherwise one container without `QUEUE_URL` polls every queue of
   * the contract, which the worker components consume together, with one worker process for the service.
   * @param service App name.
   * @param outputs The service-base outputs of the service.
   * @returns Container name, without the
   *   prefix, service and plain variables of each worker.
   */
  static workerProcesses(
    service: string,
    outputs: Pick<StackOutputs, 'fargate_environment' | 'components'>,
  ): WorkerProcess[] {
    const shared = outputs.fargate_environment?.value ?? {};
    const components = Object.entries(outputs.components?.value ?? {});
    const consumed = components.some(
      ([, component]) =>
        component.runtime === SimulatedDeploy.LAMBDA && component.queue,
    );
    if (!consumed) {
      return [
        {
          name: `${service}-${SimulatedDeploy.WORKER}`,
          service,
          environment: shared,
        },
      ];
    }
    return components
      .filter(
        ([key, component]) =>
          key.startsWith(SimulatedDeploy.WORKER_COMPONENT_PREFIX) &&
          component.runtime === SimulatedDeploy.FARGATE,
      )
      .map(([key, component]) => ({
        name: `${service}-${key}`,
        service,
        environment: { ...shared, ...component.environment },
      }));
  }

  /**
   * Writes the env file of the Lattice probe from the service-base outputs of its service.
   * @returns Path of the file.
   */
  writeLatticeProbeEnvironment(): string {
    const service = this.latticeProbeService();
    const outputs = this.outputs('service-base', `services/${service}/base`);
    return this.writeEnvFile(
      this.latticeProbeName(),
      this.runtime().forLatticeProbe(
        outputs.fargate_environment?.value ?? {},
        this.resolveSecrets(outputs.fargate_secrets?.value),
      ),
    );
  }

  /**
   * The service the Lattice probe runs, from runtime.json.
   * @returns App name.
   */
  latticeProbeService(): string {
    return this.settings.latticeProbe.service;
  }

  /**
   * The container name and network alias of the Lattice probe, without the prefix.
   * @returns The name.
   */
  latticeProbeName(): string {
    return `${this.latticeProbeService()}${SimulatedDeploy.LATTICE_PROBE_SUFFIX}`;
  }

  /**
   * The runtime settings of this deploy, once the data stack is applied.
   * @returns The settings.
   */
  runtime(): EmulatorRuntimeEnvironment {
    this.runtimeEnvironment ??= new EmulatorRuntimeEnvironment({
      root: this.root,
      endpoints: this.endpoints,
      internalSecret: this.internalSecret,
      services: this.services,
      accountId: this.accountId,
      database: this.outputs(
        SimulatedDeploy.DATA_STACK,
        SimulatedDeploy.DATA_STACK,
      ).db.value,
    });
    return this.runtimeEnvironment!;
  }

  /**
   * Reads one secret reference from the emulator that holds Secrets Manager; a secret without a value yet reads as
   * nothing.
   * @param valueFrom The ECS `valueFrom`.
   * @returns The value.
   */
  secret(valueFrom: string): string | undefined {
    const { secretId, key } =
      EmulatorRuntimeEnvironment.secretReference(valueFrom);
    const result = this.runner.run(
      this.stack.engine.name(),
      this.stack.composeArgs([
        ...this.awslocal(
          this.endpoints.emulators[this.endpoints.emulatorOf('secretsmanager')]
            .service,
        ),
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
   * @param service App name.
   * @param release `release` or `next`.
   * @param task The service-base task output.
   * @param command The command.
   */
  oneOff(
    service: string,
    release: string,
    task: TaskOutput | null | undefined,
    command: string[],
  ) {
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
      ...this.memoryLimit(),
      ...this.caMount(),
      '--env-file',
      file,
      this.image(service, release),
      ...command,
    ]);
  }

  /**
   * The mount of the emulator CA at the path `NODE_EXTRA_CA_CERTS` names, so a service trusts the TLS of the data
   * stores as it trusts the RDS bundle in AWS.
   * @returns The engine arguments.
   */
  caMount(): string[] {
    return [
      '-v',
      `${this.stack.certificates.file(EmulatorCertificates.CA)}:${EmulatorCertificates.containerCa()}:ro`,
    ];
  }

  /**
   * Requires that the PostgreSQL primary, its replica and every Valkey cluster node refuse a connection without TLS
   * and accept one with it (ADR 0050).
   * @throws Error naming each data store that accepted plain text or refused TLS.
   */
  expectPlainConnectionsRefused() {
    const problems = new EmulatorTlsProbe(this.stack).problems();
    if (problems.length > 0) {
      throw new Error(`the TLS probe failed: ${problems.join('; ')}`);
    }
    this.log(
      'The PostgreSQL primary, its replica and the Valkey cluster refuse a connection without TLS.',
    );
  }

  /**
   * The memory limit of a runtime container, on an engine that enforces one.
   * @returns The engine arguments, or none.
   */
  memoryLimit(): string[] {
    return this.stack.engine.limitsMemory()
      ? ['--memory', SimulatedDeploy.RUNTIME_MEMORY]
      : [];
  }

  /**
   * Starts OpenObserve with the root login of the deployed secret, as its ECS task reads it, so the OTLP headers the
   * services send are accepted. It does nothing when the services export no telemetry.
   */
  alignOpenObserve() {
    const outputs = this.outputs(
      'service-base',
      `services/${this.services[0]}/base`,
    );
    const valueFrom =
      outputs.fargate_secrets?.value?.[SimulatedDeploy.OTLP_HEADERS];
    if (valueFrom === undefined) return;
    const { secretId } = EmulatorRuntimeEnvironment.secretReference(valueFrom);
    const root = JSON.parse(this.secret(secretId)!);
    this.openObserve = {
      email: root.ZO_ROOT_USER_EMAIL,
      password: root.ZO_ROOT_USER_PASSWORD,
      organization: new URL(
        outputs.fargate_environment.value.OTEL_EXPORTER_OTLP_ENDPOINT,
      ).pathname
        .split('/')
        .filter((part) => part !== '')
        .at(-1),
    };
    this.stack.recreate(SimulatedDeploy.OPENOBSERVE, {
      EMULATOR_OPENOBSERVE_EMAIL: this.openObserve.email,
      EMULATOR_OPENOBSERVE_PASSWORD: this.openObserve.password,
    });
  }

  /**
   * Starts the processes of every service, its API and its worker, the Lattice probe and the gateway, and waits until
   * each API and the probe answer ready. The API of a service on Lambda also runs as a container, for the internal calls of the other services,
   * which VPC Lattice would hand to the function; the gateway sends its public routes to the function.
   * @param release `release` or `next`.
   */
  startServices(release: string) {
    if (this.openObserve === undefined) this.alignOpenObserve();
    for (const service of this.services) {
      const outputs = this.writeServiceEnvironment(service);
      this.startContainer(service, service, release, []);
      for (const worker of SimulatedDeploy.workerProcesses(service, outputs)) {
        this.writeEnvironment(
          worker.name,
          service,
          worker.environment,
          outputs.fargate_secrets?.value,
        );
        this.startContainer(
          worker.name,
          service,
          release,
          SimulatedDeploy.WORKER_COMMAND,
          worker.name,
        );
        this.workers.set(worker.name, worker);
      }
    }
    this.writeLatticeProbeEnvironment();
    this.startContainer(
      this.latticeProbeName(),
      this.latticeProbeService(),
      release,
      [],
      this.latticeProbeName(),
    );
    this.startGateway();
    for (const service of [...this.services, this.latticeProbeName()]) {
      this.untilReady(service);
    }
  }

  /**
   * Starts the gateway that routes like the edge, in place of one that runs, so it resolves the containers that run
   * now.
   */
  startGateway() {
    const config = this.writeGatewayConfig();
    const name = `${SimulatedDeploy.PREFIX}-gateway`;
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
      '--label',
      `${SimulatedDeploy.LABEL}=runtime`,
      '-p',
      `${EmulatorEndpoints.HOST}:${this.gatewayPort}:8080`,
      '-v',
      `${config}:/etc/nginx/nginx.conf:ro`,
      SimulatedDeploy.GATEWAY_IMAGE,
    ]);
  }

  /**
   * Waits until the API in a container answers ready.
   * @param name Container name without the prefix.
   * @throws Error carrying its last log lines when it never does.
   */
  untilReady(name: string) {
    const container = `${SimulatedDeploy.PREFIX}-${name}`;
    this.until(`${name} /health/ready`, container, () =>
      this.probe([
        'exec',
        container,
        'node',
        '-e',
        `fetch('${SimulatedDeploy.READY_URL}').then((r) => process.exit(r.status === 200 ? 0 : 1), () => process.exit(1))`,
      ]),
    );
  }

  /**
   * Writes the gateway configuration: the routes of the local smoke gateway, with each API that runs on Lambda sent
   * to its function URL on LocalStack instead of a container.
   * @returns Path of the file.
   */
  writeGatewayConfig(): string {
    let config = readFileSync(
      join(this.root, SimulatedDeploy.GATEWAY_CONFIG),
      'utf8',
    );
    const localstack = this.endpoints.emulators.localstack;
    for (const [service, host] of Object.entries(this.functionUrls)) {
      const upstream = `proxy_pass http://${service}:${ArtifactSmoke.PORT};`;
      if (!config.includes(upstream)) {
        throw new Error(
          `${SimulatedDeploy.GATEWAY_CONFIG} has no route to ${service}`,
        );
      }
      config = config.replaceAll(
        upstream,
        [
          `proxy_pass http://${localstack.service}:${localstack.port};`,
          `proxy_set_header Host ${host};`,
          'proxy_set_header CloudFront-Viewer-Address $remote_addr:$remote_port;',
          "proxy_set_header Connection '';",
          `proxy_read_timeout ${this.lambdaReadTimeout()}s;`,
        ].join('\n      '),
      );
    }
    mkdirSync(this.workDir, { recursive: true });
    const file = join(this.workDir, 'gateway.conf');
    writeFileSync(file, config);
    return file;
  }

  /**
   * How long the gateway waits for a Lambda API: the time LocalStack gives a function container to start, from the
   * full profile, plus the timeout of the API function, so a cold start on a slow host is not cut by the gateway.
   * @returns Seconds.
   * @throws Error when the full profile sets no `LAMBDA_RUNTIME_ENVIRONMENT_TIMEOUT`.
   */
  lambdaReadTimeout(): number {
    const match = SimulatedDeploy.LAMBDA_ENVIRONMENT_TIMEOUT.exec(
      readFileSync(join(this.root, EmulatorStack.FULL_COMPOSE), 'utf8'),
    );
    if (match === null) {
      throw new Error(
        `${EmulatorStack.FULL_COMPOSE} sets no LAMBDA_RUNTIME_ENVIRONMENT_TIMEOUT`,
      );
    }
    return Number(match[1]) + SimulatedDeploy.LAMBDA_API_TIMEOUT_SECONDS;
  }

  /**
   * Starts one long-running container on the emulator network under the name its peers call.
   * @param name Container name without the prefix, and its network alias.
   * @param service App name.
   * @param release `release` or `next`.
   * @param command Command, or none for the image default.
   * @param envFile Env file name without its extension; the service's by default.
   */
  startContainer(
    name: string,
    service: string,
    release: string,
    command: string[],
    envFile: string = service,
  ) {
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
      ...this.memoryLimit(),
      ...this.caMount(),
      '--env-file',
      join(this.envDir, `${envFile}.env`),
      this.image(service, release),
      ...command,
    ]);
  }

  /**
   * The containers that stand for the services: every API, worker and the gateway.
   * @returns Container names.
   */
  runtimeContainers(): string[] {
    return [
      ...new Set([
        ...this.services.flatMap((service) => [
          service,
          `${service}-${SimulatedDeploy.WORKER}`,
        ]),
        ...this.workers.keys(),
      ]),
      this.latticeProbeName(),
      'gateway',
    ].map((name) => `${SimulatedDeploy.PREFIX}-${name}`);
  }

  /** Writes the last log lines of every service container to the `logs` folder of the work folder, before they go. */
  saveLogs() {
    const folder = join(this.workDir, SimulatedDeploy.LOGS);
    mkdirSync(folder, { recursive: true });
    for (const name of this.runtimeContainers()) {
      const logs = this.runner.run(
        this.stack.engine.name(),
        ['logs', '--tail', SimulatedDeploy.SAVED_LOG_LINES, name],
        { cwd: this.root, env: this.env },
      );
      if (logs.status === 0) {
        writeFileSync(
          join(folder, `${name}.log`),
          `${logs.stdout}${logs.stderr}`,
        );
      }
    }
    this.log(`The logs of the service containers are in ${folder}.`);
  }

  /** Stops and removes every API, worker and the gateway this deploy started. */
  stopServices() {
    const names = this.runtimeContainers();
    this.runner.run(this.stack.engine.name(), ['rm', '-f', ...names], {
      cwd: this.root,
      env: this.env,
    });
  }

  /**
   * Runs the seed of the service that has one.
   * @param release `release` or `next`.
   */
  seed(release: string) {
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
   * The settings of the deploy-smoke suite on the emulator: the gateway as its origin, the domain of the test inbox
   * of the platform stack, and the emails Moto's SES kept as its mailbox, since no emulator runs SES receipt rules.
   * @returns The variables.
   * @throws Error when the platform stack outputs no smoke inbox.
   */
  suiteEnv(): Record<string, string> {
    const domain = this.outputs('platform', 'platform').smoke_email_domain
      ?.value;
    if (!domain) {
      throw new Error('the platform stack outputs no smoke inbox');
    }
    return {
      SMOKE_BASE_URL: `http://${EmulatorEndpoints.HOST}:${this.gatewayPort}`,
      SMOKE_MAILBOX: SimulatedDeploy.MAILBOX,
      SMOKE_MOTO_URL: this.mailUrl(),
      SMOKE_EMAIL_DOMAIN: domain,
    };
  }

  /**
   * The URL, from the host, of the emulator that answers the SES calls of the services and keeps what they send.
   * @returns The URL.
   */
  mailUrl(): string {
    return this.endpoints.hostUrl(
      this.endpoints.emulatorOf(SimulatedDeploy.MAIL_SERVICE),
      this.stack.ports(),
    );
  }

  /**
   * Runs the deploy-smoke suite against the gateway, with the test inbox of the platform stack as its mailbox.
   * @param round What the round proves, for the log.
   */
  runSuite(round: string) {
    this.log(`== deploy-smoke after the ${round}`);
    const result = this.runner.run(
      join(this.root, SimulatedDeploy.JEST),
      ['--config', SimulatedDeploy.SUITE_CONFIG, '--runInBand'],
      {
        cwd: this.root,
        env: { ...this.env, ...this.suiteEnv() },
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
   * Sends an internal call with a forged `x-amzn-lattice-identity` through every public entry and fails when one
   * answers anything a handler could have sent (ADR 0040): the gateway must not route `/internal` (404), and the
   * function URL of each Lambda API, the container port of each API and the container port of the Lattice probe must
   * refuse the call (401). The Lattice probe keeps the deployed `INTERNAL_API_AUTH=iam`, so its container port refuses
   * the call only while the header is ignored there; the same call on its Lattice target port must reach a handler,
   * which shows the identity is otherwise accepted.
   */
  expectForgedIdentityRefused() {
    this.log('== forged Lattice identity on every public entry');
    const probe = this.latticeProbeName();
    const entries = [
      {
        name: 'the gateway',
        url: `http://${SimulatedDeploy.PREFIX}-gateway:${SimulatedDeploy.GATEWAY_PORT}`,
        headers: [],
        expected: SimulatedDeploy.NOT_ROUTED,
      },
      ...Object.entries(this.functionUrls).map(([service, host]) => ({
        name: `the ${service} function URL`,
        url: `http://${this.endpoints.emulators.localstack.service}:${this.endpoints.emulators.localstack.port}`,
        headers: ['-H', `Host: ${host}`],
        expected: SimulatedDeploy.UNAUTHENTICATED,
      })),
      ...[...this.services, probe].map((service) => ({
        name: `the ${service} container port`,
        url: `http://${service}:${ArtifactSmoke.PORT}`,
        headers: [],
        expected: SimulatedDeploy.UNAUTHENTICATED,
      })),
    ];
    for (const entry of entries) {
      const status = this.forgedCall(entry.url, entry.headers);
      if (status !== entry.expected) {
        throw new Error(
          `a forged Lattice identity through ${entry.name} answered ${status}, not ${entry.expected}`,
        );
      }
    }
    const status = this.forgedCall(
      `http://${probe}:${SimulatedDeploy.LATTICE_PORT}`,
      [],
    );
    if (!SimulatedDeploy.HANDLED.test(status)) {
      throw new Error(
        `the Lattice target port of ${probe} answered ${status} to a caller identity, so the probe proves nothing`,
      );
    }
  }

  /**
   * Sends the internal call with the forged identity from inside the emulator network.
   * @param url Origin of the entry.
   * @param headers Extra curl header arguments.
   * @returns The HTTP status, `000` when nothing answered.
   */
  forgedCall(url: string, headers: string[]): string {
    return this.stack
      .compose([
        'exec',
        '-T',
        'localstack',
        'curl',
        '-s',
        '-o',
        '/dev/null',
        '-w',
        '%{http_code}',
        '-X',
        'POST',
        ...headers,
        '-H',
        'content-type: application/json',
        '-H',
        `x-amzn-lattice-identity: ${SimulatedDeploy.FORGED_IDENTITY}`,
        '--data',
        '{"input":{}}',
        `${url}${SimulatedDeploy.FORGED_CALL_PATH}`,
      ])
      .trim();
  }

  /** Waits until OpenObserve lists a traces stream, which proves the spans of the services reach it with their headers. */
  expectTraces() {
    if (this.openObserve === undefined) return;
    const { email, password, organization } = this.openObserve!;
    const authorization = Buffer.from(`${email}:${password}`).toString(
      'base64',
    );
    this.until(
      'a traces stream in OpenObserve',
      SimulatedDeploy.OPENOBSERVE.container,
      () => {
        const result = this.runner.run(
          this.stack.engine.name(),
          this.stack.composeArgs([
            'exec',
            '-T',
            'localstack',
            'curl',
            '-fs',
            '-H',
            `Authorization: Basic ${authorization}`,
            `http://${SimulatedDeploy.OPENOBSERVE.service}:5080/api/${organization}/streams?type=${SimulatedDeploy.TRACES}`,
          ]),
          { cwd: this.root, env: this.stack.composeEnvironment() },
        );
        return (
          result.status === 0 &&
          (JSON.parse(result.stdout).list ?? []).length > 0
        );
      },
    );
    this.log('The spans of the services reach OpenObserve.');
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
   * Dumps every service database, then with the services stopped drops it, runs the bootstrap again so it comes back
   * with its owner and grants, restores it from the dump, and runs the suite on the restored data.
   */
  restoreDrill() {
    const databases = this.databases();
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
    }
    this.bootstrapDatabases();
    for (const database of databases) {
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
    this.expectReplica();
    this.startServices(SimulatedDeploy.RELEASE);
    this.runSuite('restore drill');
  }

  /** Removes the containers and images of this deploy, then the emulator project with its volumes unless kept. */
  cleanUp() {
    this.rehearsal?.cleanUp();
    this.stopServices();
    if (this.applied.length > 0 && this.keep) {
      this.log(
        `Kept the applied stacks and ${EmulatorStack.PROJECT}: run the reset of emulator-cli.ts to remove them.`,
      );
    }
    for (const image of this.built) {
      this.runner.run(this.stack.engine.name(), ['rmi', image], {
        cwd: this.root,
        env: this.env,
      });
    }
    if (!this.keep) this.stack.destroy();
    rmSync(this.envDir, { recursive: true, force: true });
  }

  /**
   * The local name of the image of a service in a release.
   * @param service App name.
   * @param release `release` or `next`.
   * @returns The image tag.
   */
  image(service: string, release: string): string {
    return `${SimulatedDeploy.PREFIX}/${service}:${release}`;
  }

  /**
   * The image of a release pinned by digest, under the ECR repository name of the service, as the pipeline passes it.
   * @param service App name.
   * @param release `release` or `next`.
   * @returns `<repository>@sha256:<id>`.
   */
  imageReference(service: string, release: string): string {
    const id = this.capture(this.stack.engine.name(), [
      'image',
      'inspect',
      '--format',
      '{{.Id}}',
      this.image(service, release),
    ]).trim();
    const digest = id.startsWith('sha256:') ? id : `sha256:${id}`;
    return `${this.accountId}.dkr.ecr.us-east-1.amazonaws.com/${SimulatedDeploy.PREFIX}-${service}@${digest}`;
  }

  /**
   * The Lambda package of a release, published as the pipeline publishes it: the bundles and production
   * `node_modules` of its image, the same files the lambda stage of service.Dockerfile writes, zipped and uploaded
   * once per deploy to `lambda/<service>/<release>.zip` in the artifacts bucket of the global stack.
   * @param service App name.
   * @param release `release` or `next`.
   * @returns The `lambda_package` of the service stack.
   */
  lambdaPackage(
    service: string,
    release: string,
  ): { s3_bucket: string; s3_key: string } {
    const key = `lambda/${service}/${release}.zip`;
    this.artifactsBucket ??= this.outputs(
      'global',
      'global',
    ).artifacts_bucket.value;
    this.published ??= new Set();
    if (!this.published!.has(key)) {
      const zip = this.packageZip(service, release);
      this.must('curl', [
        '-fsS',
        '-X',
        'PUT',
        '--data-binary',
        `@${zip}`,
        `${this.endpoints.hostUrl(this.endpoints.emulatorOf('s3'), this.stack.ports())}/${this.artifactsBucket}/${key}`,
      ]);
      rmSync(zip, { force: true });
      this.published!.add(key);
    }
    return { s3_bucket: this.artifactsBucket, s3_key: key };
  }

  /**
   * Zips the Lambda package of a release: the bundles and production `node_modules` of its image, the same files the
   * lambda stage of service.Dockerfile writes, with the files at the root of the zip.
   * @param service App name.
   * @param release `release` or `next`.
   * @returns Path of the zip, which the caller removes.
   */
  packageZip(service: string, release: string): string {
    const name = `${service}-${release}`;
    const zip = join(this.workDir, 'lambda', `${name}.zip`);
    const files = join(this.workDir, 'lambda', name);
    const container = `${SimulatedDeploy.PREFIX}-package-${name}`;
    rmSync(files, { recursive: true, force: true });
    mkdirSync(join(this.workDir, 'lambda'), { recursive: true });
    this.engine(['create', '--name', container, this.image(service, release)]);
    try {
      this.engine(['cp', `${container}:${SimulatedDeploy.APP_DIR}`, files]);
    } finally {
      this.runner.run(this.stack.engine.name(), ['rm', '-f', container], {
        cwd: this.root,
        env: this.env,
      });
    }
    rmSync(zip, { force: true });
    this.must('python3', [
      '-I',
      '-m',
      'zipfile',
      '-c',
      zip,
      ...this.entries(files),
    ]);
    rmSync(files, { recursive: true, force: true });
    return zip;
  }

  /**
   * The top-level entries of a folder, so a zip of them has the files at its root.
   * @param folder Folder.
   * @returns Absolute paths.
   */
  entries(folder: string): string[] {
    return readdirSync(folder)
      .sort()
      .map((entry) => join(folder, entry));
  }

  /**
   * `terraform output -json` of one applied stack in the work tree.
   * @param stack Stack folder.
   * @param values Values folder under environments/dev.
   * @returns The outputs, or nothing when there are none.
   */
  outputs(stack: string, values: string): StackOutputs {
    const code = this.init(stack, values);
    const text = this.capture('terraform', [
      `-chdir=${code}`,
      'output',
      '-json',
    ]);
    return text.trim() === '' ? ({} as StackOutputs) : JSON.parse(text);
  }

  /**
   * Initializes one stack of the work tree on the state of a values folder.
   * @param stack Stack folder.
   * @param values Values folder under environments/dev.
   * @returns The folder of the stack.
   */
  init(stack: string, values: string): string {
    const code = join(this.tfRoot, 'stacks', stack);
    this.must('terraform', [
      `-chdir=${code}`,
      'init',
      '-input=false',
      '-reconfigure',
      `-backend-config=${join(this.tfRoot, 'environments', this.environment, values, 'backend.tfvars')}`,
    ]);
    return code;
  }

  /**
   * One value of a backend file of the environment.
   * @param file Path under environments/dev.
   * @param name Key.
   * @returns The value.
   */
  backendValue(file: string, name: string): string {
    const text = readFileSync(
      join(
        this.root,
        'backend/infra/terraform/environments',
        this.environment,
        file,
      ),
      'utf8',
    );
    const match = new RegExp(`^${name}\\s*=\\s*"([^"]+)"`, 'm').exec(text);
    if (match === null) throw new Error(`${file} has no ${name}`);
    return match[1];
  }

  /**
   * Runs `deploy-aws.sh` from the work tree with the emulator environment, again when Terraform could not start a
   * provider plugin in time, with the provider plugins shared through one cache.
   * @param args Its arguments.
   * @param variables Extra variables.
   */
  deployAws(args: string[], variables: Record<string, string>) {
    mkdirSync(dirname(this.actionLog), { recursive: true });
    mkdirSync(this.env.TF_PLUGIN_CACHE_DIR!, { recursive: true });
    rmSync(this.actionLog, { force: true });
    const label = `deploy-aws.sh ${args.join(' ')}`;
    const result = this.retry.run(
      label,
      'bash',
      [join(this.root, SimulatedDeploy.DEPLOY_AWS), ...args],
      {
        cwd: this.root,
        env: {
          ...this.env,
          ...variables,
          TF_LOG_PROVIDER: 'DEBUG',
          TF_LOG_PATH: this.actionLog,
        },
        inherit: true,
      },
    );
    this.recordCalls(args);
    if (result.status !== 0) {
      throw new Error(TerraformPluginRetry.failure(label, result));
    }
  }

  /**
   * Adds the AWS calls of the provider log of one deploy-aws.sh run to its stack: a destroy to `destroy`, a plan or
   * an apply to `apply`. The log is removed afterwards, since it holds request bodies.
   * @param args The deploy-aws.sh arguments: action, stack and service.
   */
  recordCalls(args: string[]) {
    if (!existsSync(this.actionLog)) return;
    const [action, stack] = args;
    const phase = action === 'destroy' ? 'destroy' : 'apply';
    const calls = ProviderLogCalls.parse(readFileSync(this.actionLog, 'utf8'));
    rmSync(this.actionLog, { force: true });
    this.recorded[stack] ??= { apply: [], destroy: [] };
    this.recorded[stack][phase] = [
      ...new Set([...this.recorded[stack][phase], ...calls]),
    ].sort();
  }

  /**
   * Writes the calls of this run to `recorded` of deploy-actions.json, keeping its reviewed list, after a run that
   * applied and destroyed every stack; any other run writes them to `actions/recorded.json` of the work folder.
   * @param complete Whether every stack was applied and destroyed.
   */
  writeRecordedActions(complete: boolean) {
    const file = complete
      ? this.actionsFile
      : join(dirname(this.actionLog), 'recorded.json');
    const document =
      complete && existsSync(file)
        ? JSON.parse(readFileSync(file, 'utf8'))
        : { reviewed: {} };
    document.recorded = Object.fromEntries(
      Object.keys(this.recorded)
        .sort()
        .map((stack) => [stack, this.recorded[stack]]),
    );
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(document, null, 2)}\n`);
    this.log(`The AWS calls of every stack are in ${file}.`);
  }

  /**
   * The single value one query returns on a database of the emulator primary, read as its master user.
   * @param database Database name.
   * @param sql Query of one row and one column.
   * @returns The value.
   */
  psqlValue(database: string, sql: string): string {
    return this.stack
      .compose([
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
        '-tAc',
        sql,
      ])
      .trim();
  }

  /**
   * Runs a SQL statement in one database of the emulator PostgreSQL.
   * @param database Database.
   * @param sql Statement.
   * @param mayExist Whether an error is accepted, as for a database that already exists.
   */
  psql(database: string, sql: string, mayExist: boolean = false) {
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
   * The compose arguments that run `awslocal` in an emulator container as this emulated account.
   * @param service Compose service of the emulator.
   * @returns The arguments, before those of the AWS CLI.
   */
  awslocal(service: string): string[] {
    return [
      'exec',
      '-T',
      '-e',
      `AWS_ACCESS_KEY_ID=${this.accountId}`,
      '-e',
      `AWS_SECRET_ACCESS_KEY=${EmulatorEndpoints.CREDENTIAL}`,
      service,
      'awslocal',
    ];
  }

  /**
   * Runs a command in one emulator container and throws when it fails.
   * @param service Compose service of the emulator stack.
   * @param command Command.
   */
  exec(service: string, command: string[]) {
    this.stack.compose(['exec', '-T', service, ...command]);
  }

  /**
   * Runs an engine command and throws when it fails.
   * @param args Engine arguments.
   * @returns Its output.
   */
  engine(args: string[]): string {
    return this.must(this.stack.engine.name(), args);
  }

  /**
   * Runs an engine command and reports whether it exited 0.
   * @param args Engine arguments.
   * @returns Whether it passed.
   */
  probe(args: string[]): boolean {
    return (
      this.runner.run(this.stack.engine.name(), args, {
        cwd: this.root,
        env: this.env,
      }).status === 0
    );
  }

  /**
   * Runs a command and throws when it fails.
   * @param command Executable.
   * @param args Arguments.
   * @returns Its output.
   */
  must(command: string, args: string[]): string {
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
   * @param command Executable.
   * @param args Arguments.
   * @returns Its output.
   */
  capture(command: string, args: string[]): string {
    return this.must(command, args);
  }

  /**
   * Repeats a probe until it passes.
   * @param what What is awaited, for the error.
   * @param container Container whose last log lines the error carries.
   * @param probe Returns true once ready.
   * @throws Error when it never passes.
   */
  until(what: string, container: string, probe: () => boolean) {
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
