import assert from 'node:assert/strict';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ContainerEngine,
  EmulatorCertificates,
  EmulatorCoverage,
  EmulatorEndpoints,
  EmulatorStack,
} from '../emulator.ts';
import {
  EmulatorRuntimeEnvironment,
  SimulatedDeploy,
  TerraformPluginRetry,
  TfvarsOverride,
  type BaseComponent,
} from '../simulated-deploy.ts';
import type {
  CommandOptions,
  CommandResult,
} from '../../scripts/command-runner.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
const SECRET_ARN =
  'arn:aws:secretsmanager:us-east-1:000000000000:secret:node-template-dev-identity-keys-Ab12';
const ROOT_SECRET_ARN =
  'arn:aws:secretsmanager:us-east-1:000000000000:secret:node-template-dev-openobserve-root-Ef56';
const PROXY =
  'node-template-dev-postgres.proxy-abc.us-east-1.rds.amazonaws.com';
const READER =
  'node-template-dev-postgres-replica-1.abc.us-east-1.rds.amazonaws.com';
const DATABASE = {
  proxy_endpoint: PROXY,
  reader_endpoints: [READER],
  port: 5432,
};
const DB_INSTANCES = JSON.stringify({
  main: {
    primary: { host: PROXY, port: 5432 },
    replicas: [{ host: READER, port: 5432 }],
  },
});

const environmentOf = (service: string): Record<string, string> => ({
  SERVICE_NAME: service,
  AWS_REGION: 'us-east-1',
  DB_AUTH: 'iam',
  DB_USER: `${service}_app`,
  DB_READER_USER: `${service}_reader`,
  DB_SSL: 'true',
  DB_INSTANCES,
  DB_CATALOG_INSTANCE: 'main',
  VALKEY_HOST: 'valkey-cluster-1',
  VALKEY_PORT: '6379',
  VALKEY_CLUSTER: 'true',
  VALKEY_USER: `node-template-dev-${service}`,
  VALKEY_TLS: 'true',
  INTERNAL_API_AUTH: 'iam',
  INTERNAL_API_SIGNER: 'sigv4',
  INTERNAL_API_ROLE_PREFIX: 'node-template-dev',
  INTERNAL_API_CALLERS: 'identity,reports',
  MESSAGING_NAME_PREFIX: 'node-template-dev',
  OTEL_EXPORTER_OTLP_ENDPOINT:
    'https://internal-otel-123.us-east-1.elb.amazonaws.com/api/default',
});

const queueUrlOf = (queue: string): string =>
  `http://sqs.us-east-1.localhost.localstack.cloud:4566/000000000000/node-template-dev-${queue}`;

const BILLING_COMPONENTS: Record<string, BaseComponent> = {
  api: { runtime: 'fargate', queue: null, environment: {} },
  'worker-usage': {
    runtime: 'fargate',
    queue: 'billing-usage',
    environment: { QUEUE_URL: queueUrlOf('billing-usage') },
  },
  'consumer-identity': {
    runtime: 'lambda',
    queue: 'billing-identity',
    environment: { QUEUE_URL: queueUrlOf('billing-identity') },
  },
};

const componentsOf = (
  service: string,
  billingComponents: Record<string, BaseComponent>,
): Record<string, BaseComponent> =>
  service === 'billing'
    ? billingComponents
    : {
        api: { runtime: 'fargate', queue: null, environment: {} },
        'worker-main': {
          runtime: 'fargate',
          queue: `${service}-main`,
          environment: { QUEUE_URL: queueUrlOf(`${service}-main`) },
        },
      };

const baseOutputs = (
  service: string,
  billingComponents: Record<string, BaseComponent> = BILLING_COMPONENTS,
) => ({
  components: { value: componentsOf(service, billingComponents) },
  fargate_environment: { value: environmentOf(service) },
  lambda_environment: {
    value: { ...environmentOf(service), SECRETS_MAP: '{}' },
  },
  fargate_secrets: {
    value: {
      IDENTITY_SIGNING_KEYS: `${SECRET_ARN}:keys::`,
      OTEL_EXPORTER_OTLP_HEADERS: `${ROOT_SECRET_ARN}:OTLP_HEADERS::`,
    },
  },
  migrate_task: { value: { cluster_arn: 'arn:cluster' } },
  ...(service === 'identity'
    ? {
        signing_keys_task: {
          value: {
            environment: { IDENTITY_SIGNING_KEYS_SECRET_ARN: SECRET_ARN },
          },
        },
        seed_task: { value: { cluster_arn: 'arn:cluster' } },
      }
    : {}),
});

const SERVICES = ['billing', 'identity', 'notifications', 'reports', 'tasks'];

const INBOX_QUEUE = queueUrlOf('smoke-inbox');
const MOTO_URL = 'http://127.0.0.1:5050';

const platformOutputs = () => ({
  smoke_inbox_queue_url: { value: INBOX_QUEUE },
  smoke_email_domain: { value: 'smoke-inbox.dev.example.com' },
});

const dataOutputs = () => ({
  db: { value: DATABASE },
  service_databases: {
    value: Object.fromEntries(
      SERVICES.map((service) => [
        service,
        {
          catalog: `${service}_catalog`,
          shards: [`${service}_shard_0`, `${service}_shard_1`],
        },
      ]),
    ),
  },
  emulator_db_bootstrap: {
    value: {
      users: [
        {
          name: 'tasks_app',
          rds_iam: false,
          secret_arn:
            'arn:aws:secretsmanager:us-east-1:000000000000:secret:tasks-app-Gh78',
        },
        { name: 'tasks_reader', rds_iam: true },
      ],
      databases: [{ name: 'tasks_catalog', owner: 'tasks_owner' }],
      extensions: ['pg_stat_statements'],
    },
  },
});

const messagingOutputs = () => ({
  queue_names: {
    value: { 'billing-identity': 'node-template-dev-billing-identity' },
  },
  dlq_arns: {
    value: {
      'billing-identity':
        'arn:aws:sqs:us-east-1:000000000000:node-template-dev-billing-identity-dlq',
    },
  },
});

const serviceOutputs = (service: string) =>
  service === 'tasks'
    ? {
        api_runtime: { value: 'lambda' },
        lambda_functions: {
          value: { api: { name: 'node-template-dev-tasks-api' } },
        },
      }
    : { api_runtime: { value: 'fargate' }, lambda_functions: { value: {} } };

/** A failure the fake gives the commands that hold its pattern, `times` times. */
type FakeError = { pattern: string; message: string; times: number };

/** Builds the result of one faked command. */
type Answer = (
  stdout?: string,
  status?: number,
  stderr?: string,
) => CommandResult;

/**
 * Records every command and answers like the emulator: outputs of the stack the last init chose, an empty signing
 * key secret until the signing-keys task ran, image ids, a copied image folder, a function URL once created, a
 * traces stream, the change count of a plan, for a forged Lattice identity 404 from the gateway, 200 from the
 * Lattice target port of the probe (or `latticeAnswer`) and 401 from every other entry, and a refusal for every
 * connection to a data store without TLS (unless `plainAccepted`). Each of `errors` fails the commands that hold its
 * `pattern` with its `message` on the error output, `times` times. Like the command runner, an inherited run returns no
 * output and copies its error output to its `transcript`.
 */
class FakeCommands {
  calls: { line: string; options: CommandOptions }[];
  changes: string;
  failing: string[];
  errors: FakeError[];
  backend: string;
  keysWritten: boolean;
  urls: Set<string>;
  forgedAnswer: string | undefined;
  latticeAnswer: string;
  plainAccepted: boolean;
  appliedTypes: string[];
  deadLettered: string;
  handled: string;
  billingComponents: Record<string, BaseComponent>;
  envFiles: Record<string, string>;

  constructor(
    options: {
      changes?: string;
      failing?: string[];
      errors?: FakeError[];
      forgedAnswer?: string;
      latticeAnswer?: string;
      plainAccepted?: boolean;
      appliedTypes?: string[];
      missingType?: string;
      deadLettered?: string;
      handled?: string;
      billingComponents?: Record<string, BaseComponent>;
    } = {},
  ) {
    this.calls = [];
    this.changes = options.changes ?? '0';
    this.failing = options.failing ?? [];
    this.errors = (options.errors ?? []).map((error) => ({ ...error }));
    this.backend = '';
    this.keysWritten = false;
    this.urls = new Set();
    this.forgedAnswer = options.forgedAnswer;
    this.latticeAnswer = options.latticeAnswer ?? '200';
    this.plainAccepted = options.plainAccepted ?? false;
    this.appliedTypes = (
      options.appliedTypes ??
      new EmulatorCoverage(ROOT).typesIn(EmulatorCoverage.EMULATED)
    ).filter((type) => type !== options.missingType);
    this.deadLettered = options.deadLettered ?? '0';
    this.handled = options.handled ?? '2';
    this.billingComponents = options.billingComponents ?? BILLING_COMPONENTS;
    this.envFiles = {};
  }

  static answer(options: CommandOptions, result: CommandResult): CommandResult {
    if (!options.inherit) return result;
    if (options.transcript !== undefined && result.stderr !== '')
      appendFileSync(options.transcript, result.stderr);
    return { status: result.status, stdout: '', stderr: '' };
  }

  static plain(line: string): boolean {
    return (
      line.includes('sslmode=disable') ||
      (line.includes('valkey-cli') &&
        line.includes('ping | grep') &&
        !line.includes('--tls'))
    );
  }

  run(
    command: string,

    args: string[],

    options: CommandOptions = {},
  ): CommandResult {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const answer = (stdout = '', status = 0, stderr = '') =>
      FakeCommands.answer(options, { status, stdout, stderr });
    if (this.failing.some((pattern) => line.includes(pattern)))
      return answer('', 1);
    const error = this.errors.find(
      (candidate) => line.includes(candidate.pattern) && candidate.times > 0,
    );
    if (error !== undefined) {
      error.times -= 1;
      return answer('', 1, error.message);
    }
    if (FakeCommands.plain(line)) return answer('', this.plainAccepted ? 0 : 1);
    if (line.includes('deploy-aws.sh') && options.env?.TF_LOG_PATH) {
      writeFileSync(
        options.env.TF_LOG_PATH,
        args[1] === 'destroy'
          ? '[DEBUG] HTTP Request Sent: rpc.method=S3/DeleteBucket\n'
          : '[DEBUG] HTTP Request Sent: rpc.method="CloudWatch Logs/CreateLogGroup"\n[DEBUG] rpc.method=S3/CreateBucket\n',
      );
    }
    const envFile = args.indexOf('--env-file');
    if (envFile !== -1) {
      this.envFiles[args[args.indexOf('--name') + 1]] = readFileSync(
        args[envFile + 1],
        'utf8',
      );
    }
    const init = args.find((arg) => arg.startsWith('-backend-config='));
    if (init !== undefined) this.backend = init;
    if (line.includes(' output -json'))
      return answer(JSON.stringify(this.outputs()));
    if (line.includes('signing-keys.mjs')) this.keysWritten = true;
    if (line.includes('get-secret-value')) return this.secret(line, answer);
    if (line.includes('get-function-url-config')) {
      return this.urls.size === 0
        ? answer('', 254)
        : answer('http://abc123.lambda-url.us-east-1.localstack:4566/\n');
    }
    if (line.includes('create-function-url-config')) {
      this.urls.add(line);
      return answer('http://abc123.lambda-url.us-east-1.localstack:4566/\n');
    }
    if (line.includes('x-amzn-lattice-identity')) {
      if (this.forgedAnswer !== undefined) return answer(this.forgedAnswer);
      if (line.includes(':3001/')) return answer(this.latticeAnswer);
      return answer(line.includes('nt-emulator-gateway') ? '404' : '401');
    }
    if (line.includes('streams?type=traces')) {
      return answer('{"list":[{"name":"default"}]}');
    }
    if (args[0] === 'cp') {
      mkdirSync(args[2], { recursive: true });
      writeFileSync(join(args[2], 'lambda.mjs'), '');
    }
    if (line.includes('emulator_db_bootstrap.py')) {
      return answer('{"created_roles":["tasks_app"]}\n');
    }
    if (line.endsWith(' state list')) {
      return answer(
        [
          'module.lattice[0].aws_vpclattice_service.this',
          'data.aws_vpclattice_service.peer',
          ...this.appliedTypes.map((type) => `module.any["a.b"].${type}.this`),
        ].join('\n'),
      );
    }
    if (line.includes('sqs get-queue-url')) {
      const name = line.split('--queue-name ')[1].split(' ')[0];
      return answer(`http://localstack:4566/000000000000/${name}\n`);
    }
    if (line.includes('sqs get-queue-attributes')) {
      const dead = line.includes('-dlq ');
      return answer(
        JSON.stringify({
          ApproximateNumberOfMessages: dead ? this.deadLettered : '0',
          ApproximateNumberOfMessagesNotVisible: '0',
        }),
      );
    }
    if (line.includes(' -tAc SELECT count(*) FROM billing_members')) {
      return answer(`${this.handled}\n`);
    }
    if (line.includes('plan-changes-cli.ts count'))
      return answer(`${this.changes}\n`);
    if (line.includes('image inspect')) return answer('sha256:0123abcd\n');
    return answer();
  }

  outputs() {
    const service = /services\/([a-z]+)\//.exec(this.backend)?.[1]!;
    if (this.backend.includes('/base/')) {
      return baseOutputs(service, this.billingComponents);
    }
    if (service !== undefined) return serviceOutputs(service);
    if (this.backend.includes('/data/')) return dataOutputs();
    if (this.backend.includes('/messaging/')) return messagingOutputs();
    if (this.backend.includes('/platform/')) return platformOutputs();
    if (this.backend.includes('/global/')) {
      return { artifacts_bucket: { value: 'node-template-dev-artifacts' } };
    }
    return {};
  }

  secret(line: string, answer: Answer): CommandResult {
    if (line.includes('keys') && !this.keysWritten) return answer('', 255);
    if (line.includes('openobserve-root')) {
      return answer(
        JSON.stringify({
          ZO_ROOT_USER_EMAIL: 'observability@example.com',
          ZO_ROOT_USER_PASSWORD: 'from-the-root-secret',
          OTLP_HEADERS: 'Authorization=Basic%20abc',
        }),
      );
    }
    return answer('{"keys":[{"kid":"k1"}],"password":"from-the-user-secret"}');
  }

  lines() {
    return this.calls.map((call) => call.line);
  }

  index(fragment: string, from: number = 0): number {
    return this.lines().findIndex(
      (line, i) => i >= from && line.includes(fragment),
    );
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

/** Records the work tree it was asked to prepare and names the types the emulator cannot delete. */
class RecordingTerraform {
  target: string | undefined;

  prepare(target: string): string[] {
    this.target = target;
    cpSync(
      join(ROOT, 'backend/infra/terraform/environments'),
      join(target, 'backend/infra/terraform/environments'),
      { recursive: true },
    );
    return [];
  }

  undeletableTypes(): string[] {
    return ['aws_vpclattice_service'];
  }
}

const folders: string[] = [];
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const deployWith = (
  commands: FakeCommands,
  options: { profile?: string; build?: boolean; environment?: string } = {},
) => {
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
    profile: options.profile ?? EmulatorStack.FULL,
  });
  const lines: string[] = [];
  const deploy = new SimulatedDeploy({
    root: ROOT,
    stack,
    terraform: new RecordingTerraform(),
    endpoints: new EmulatorEndpoints(ROOT),
    runner: commands,
    sleeper: new InstantSleeper(),
    log: (line: string): void => {
      lines.push(line);
    },
    env,
    workDir,
    actionsFile: join(workDir, 'deploy-actions.json'),
    build: options.build ?? true,
    keep: false,
    gatewayPort: '18580',
    environment: options.environment,
  });
  return { deploy, lines, workDir };
};

describe('SimulatedDeploy', () => {
  it('runs every command of an environment as its own emulated account', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands, { environment: 'staging' });

    deploy.secret(SECRET_ARN);

    assert.equal(deploy.env.AWS_ACCESS_KEY_ID, '000000000002');
    assert.equal(deploy.env.ENV, 'staging');
    assert.equal(deploy.env.AWS_ENDPOINT_URL, 'http://127.0.0.1:4566');
    assert.equal(deploy.env.AWS_ENDPOINT_URL_ECR, 'http://127.0.0.1:5050');
    assert.match(
      commands.lines().at(-1)!,
      / exec -T -e AWS_ACCESS_KEY_ID=000000000002 -e AWS_SECRET_ACCESS_KEY=test localstack awslocal secretsmanager get-secret-value /,
    );
    assert.deepEqual(deploy.services, SERVICES);
  });

  it('applies every stack in the pipeline order, the bootstrap after data and each service tasks in between', () => {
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
    const data = commands.index('deploy-aws.sh apply data');
    const bootstrap = commands.index('emulator_db_bootstrap.py', data);
    const replica = commands.index('exec -T postgres-replica', bootstrap);
    assert.ok(data < bootstrap && bootstrap < replica);
    assert.ok(replica < commands.index('deploy-aws.sh apply messaging'));
    const base = commands.index('deploy-aws.sh apply service-base identity');
    const keys = commands.index('signing-keys.mjs', base);
    const migrate = commands.index('migrate.mjs all', base);
    const service = commands.index('deploy-aws.sh apply service identity');
    assert.ok(base < keys && keys < migrate && migrate < service);
    assert.equal(
      commands
        .lines()
        .slice(base, service)
        .filter((line) => line.includes('migrate.mjs all')).length,
      1,
    );
    assert.ok(
      !commands.lines().some((line) => /\bshard_instances\b/i.test(line)),
    );
  });

  it('applies the data stack with one replica in its copy of the dev values, which win over any variable', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    deploy.run();

    const values = (root: string): string =>
      readFileSync(
        join(
          root,
          'backend/infra/terraform/environments/dev/data/terraform.tfvars',
        ),
        'utf8',
      );
    assert.match(values(workDir), /^db_read_replica_count = 1$/m);
    assert.match(values(ROOT), /^db_read_replica_count += 0$/m);
    assert.ok(
      commands.calls
        .filter((call) => call.line.includes('deploy-aws.sh'))
        .every(
          (call) =>
            call.options.env!.TF_VAR_db_read_replica_count === undefined,
        ),
    );
  });

  it('hands the bootstrap handler the invocation input and the passwords of the user secrets, then removes them', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);
    let request;
    const run = commands.run.bind(commands);
    commands.run = (command, args, options) => {
      if (args.some((arg) => arg.endsWith('emulator_db_bootstrap.py'))) {
        const mount = args.find((arg) =>
          arg.endsWith(`:${SimulatedDeploy.BOOTSTRAP_REQUEST}:ro`),
        )!;
        request = JSON.parse(readFileSync(mount.split(':')[0], 'utf8'));
      }
      return run(command, args, options);
    };

    deploy.run();

    assert.deepEqual(request!.event.extensions, ['pg_stat_statements']);
    assert.deepEqual(request!.passwords, { tasks_app: 'from-the-user-secret' });
    assert.equal(request!.master.username, 'platform');
    assert.equal(request!.host, 'postgres');
    assert.equal(request!.port, '5432');
    assert.equal(request!.ca_file, EmulatorCertificates.containerCa());
    assert.equal(
      readdirSync(workDir, { recursive: true }).some((name) =>
        String(name).endsWith('db-bootstrap.json'),
      ),
      false,
    );
  });

  it('runs the bootstrap in the Lambda Python image of the handler runtime on the emulator network, not on the host', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    deploy.run();

    const bootstrap = commands
      .lines()
      .find((line) => line.includes('emulator_db_bootstrap.py'))!;
    assert.match(
      bootstrap,
      / run --rm --network nt-emulator .*--entrypoint python3 public\.ecr\.aws\/lambda\/python:3\.13@sha256:[0-9a-f]{64} -B -I \/infra\/rehearsal\/emulator_db_bootstrap\.py \/run\/db-bootstrap\.json$/,
    );
    assert.match(bootstrap, / -v \S+\/backend\/infra:\/infra:ro /);
    assert.ok(
      !commands
        .lines()
        .some((line) => /^python3? .*emulator_db_bootstrap/.test(line)),
    );
    const runtime = /runtime\s*=\s*"python(\d+\.\d+)"/.exec(
      readFileSync(
        join(ROOT, 'backend/infra/terraform/modules/rds-postgres/main.tf'),
        'utf8',
      ),
    )![1];
    assert.ok(
      SimulatedDeploy.PYTHON_IMAGE.includes(`/lambda/python:${runtime}@`),
    );
  });

  it('uses release images loaded under localhost/, tags them with the deploy name and removes only that tag', () => {
    const commands = new FakeCommands();
    const inspected = commands.run.bind(commands);
    commands.run = (command, args, options) => {
      const line = [command, ...args].join(' ');
      if (/ image inspect nt-emulator\/\w+:release$/.test(line)) {
        commands.calls.push({ line, options: options as CommandOptions });
        return { status: 1, stdout: '', stderr: 'no such image' };
      }
      return inspected(command, args, options);
    };
    const { deploy } = deployWith(commands, { build: false });

    assert.equal(deploy.run(), 0);

    const lines = commands.lines();
    assert.ok(
      lines.some((line) =>
        line.endsWith(
          ' tag localhost/nt-emulator/tasks:release nt-emulator/tasks:release',
        ),
      ),
    );
    assert.ok(
      lines.some((line) => line.endsWith(' rmi nt-emulator/tasks:release')),
    );
    assert.ok(!lines.some((line) => line.includes(' rmi localhost/')));
    assert.ok(!lines.some((line) => / build -f /.test(line)));
  });

  it('fails before applying when a release image is loaded under neither name', () => {
    const commands = new FakeCommands();
    const run = commands.run.bind(commands);
    commands.run = (command, args, options) => {
      const line = [command, ...args].join(' ');
      if (
        / image inspect (localhost\/)?nt-emulator\/tasks:release$/.test(line)
      ) {
        commands.calls.push({ line, options: options as CommandOptions });
        return { status: 1, stdout: '', stderr: 'no such image' };
      }
      return run(command, args, options);
    };
    const { deploy, lines } = deployWith(commands, { build: false });

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /needs the release images.*nt-emulator\/tasks:release/.test(line),
      ),
    );
    assert.equal(commands.index('deploy-aws.sh apply'), -1);
  });

  it('moves the queue of runtime.json to a Lambda consumer in the copy of the dev values, never in the repository', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const values = (root: string): string =>
      readFileSync(
        join(
          root,
          'backend/infra/terraform/environments/dev/services/billing/base/terraform.tfvars',
        ),
        'utf8',
      );
    const copied = values(workDir);
    assert.match(
      copied,
      /^consumers = \{\n  identity = \{ queue = "billing-identity" \}\n\}$/m,
    );
    assert.doesNotMatch(
      copied,
      /identity = \{ queue = "billing-identity" \}\n  \}/,
    );
    assert.match(
      copied,
      /^workers = \{\n  usage = \{ queue = "billing-usage" \}\n\}$/m,
    );
    assert.doesNotMatch(values(ROOT), /^consumers/m);
  });

  it('requires that the Lambda consumer handled its messages after the suite, with its dead-letter queue empty', () => {
    const commands = new FakeCommands();
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const suite = commands.index('jest --config');
    const handled = commands.index('SELECT count(*) FROM billing_members');
    assert.ok(suite < handled);
    assert.ok(
      commands.index(
        'get-queue-url --queue-name node-template-dev-billing-identity-dlq',
      ) > suite,
    );
    assert.ok(
      lines.some((line) =>
        /Lambda consumer of billing-identity handled/.test(line),
      ),
    );
  });

  it('runs each Fargate worker of the service with a Lambda consumer on its own queue, and one worker elsewhere', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const runs = commands
      .lines()
      .filter((line) => line.startsWith('docker run -d --name'));
    const usage = runs.find((line) =>
      line.includes('--name nt-emulator-billing-worker-usage '),
    );
    assert.ok(usage?.endsWith(' node worker.mjs'));
    assert.ok(
      !runs.some((line) => line.includes('nt-emulator-billing-worker ')),
    );
    assert.ok(
      runs.some((line) => line.includes('--name nt-emulator-identity-worker ')),
    );
    assert.ok(
      commands.envFiles['nt-emulator-billing-worker-usage'].includes(
        `QUEUE_URL=${queueUrlOf('billing-usage')}`,
      ),
    );
    for (const [name, env] of Object.entries(commands.envFiles)) {
      assert.ok(!env.includes('node-template-dev-billing-identity'), name);
    }
  });

  it('fails when a worker container of the service could poll the queue of its Lambda consumer', () => {
    const commands = new FakeCommands({
      billingComponents: {
        ...BILLING_COMPONENTS,
        'worker-identity': {
          runtime: 'fargate',
          queue: 'billing-identity',
          environment: { QUEUE_URL: queueUrlOf('billing-identity') },
        },
      },
    });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /billing-worker-identity could poll billing-identity/.test(line),
      ),
    );
    assert.equal(commands.index('SELECT count(*) FROM billing_members'), -1);
  });

  it('fails when the Lambda consumer dead-lettered a message', () => {
    const commands = new FakeCommands({ deadLettered: '1' });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(lines.some((line) => /dead-lettered 1 messages/.test(line)));
  });

  it('fails when the Lambda consumer never wrote what its handler writes', () => {
    const commands = new FakeCommands({ handled: '0' });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) => /Lambda consumer of billing-identity/.test(line)),
    );
  });

  it('fails when a type coverage.json marks emulated is in no applied state', () => {
    const commands = new FakeCommands({
      missingType: 'aws_lambda_event_source_mapping',
    });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /marks aws_lambda_event_source_mapping emulated, but no applied stack holds one/.test(
          line,
        ),
      ),
    );
    assert.equal(commands.index('jest --config'), -1);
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
    const next = commands.index('nt-emulator/billing:next', suites[0]);
    const back = commands.index('nt-emulator/billing:release', next);
    assert.ok(suites[0] < next && next < back && back < suites[1]);
    const dump = commands.index('pg_dump', suites[1]);
    const drop = commands.index(
      'DROP DATABASE tasks_shard_0 WITH (FORCE)',
      dump,
    );
    const bootstrap = commands.index('emulator_db_bootstrap.py', drop);
    const restore = commands.index('pg_restore', bootstrap);
    assert.ok(
      dump < drop &&
        drop < bootstrap &&
        bootstrap < restore &&
        restore < suites[2],
    );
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

  it('forgets from each state what the emulator cannot delete right before it destroys the stack', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const destroy = commands.index('deploy-aws.sh destroy service tasks');
    const forget = commands
      .lines()
      .findLastIndex((line, i) => i < destroy && line.includes(' state rm '));
    assert.ok(forget > 0);
    assert.match(
      commands.lines()[forget],
      /state rm module\.lattice\[0\]\.aws_vpclattice_service\.this$/,
    );
    assert.equal(
      SimulatedDeploy.typeOf('data.aws_vpclattice_service.peer'),
      undefined,
    );
    assert.equal(
      SimulatedDeploy.typeOf('module.a["x"].aws_sqs_queue.this[0]'),
      'aws_sqs_queue',
    );
  });

  it('pins the service stacks to an image digest and the Lambda package of that image', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    deploy.run();

    const apply = commands.calls.find((call) =>
      call.line.includes('deploy-aws.sh apply service tasks'),
    )!;
    assert.equal(
      apply.options.env!.TF_VAR_image,
      '000000000000.dkr.ecr.us-east-1.amazonaws.com/nt-emulator-tasks@sha256:0123abcd',
    );
    assert.deepEqual(JSON.parse(apply.options.env!.TF_VAR_lambda_package!), {
      s3_bucket: 'node-template-dev-artifacts',
      s3_key: 'lambda/tasks/release.zip',
    });
    const create = commands.index(
      'create --name nt-emulator-package-tasks-release nt-emulator/tasks:release',
    );
    const copy = commands.index(
      'cp nt-emulator-package-tasks-release:/app',
      create,
    );
    const upload = commands.index(
      `--data-binary @${join(workDir, 'lambda', 'tasks-release.zip')} http://127.0.0.1:4566/node-template-dev-artifacts/lambda/tasks/release.zip`,
      copy,
    );
    assert.ok(create < copy && copy < upload);
    const lambda = JSON.parse(
      apply.options.env!.TF_VAR_emulator_lambda_environment!,
    );
    assert.deepEqual(
      JSON.parse(apply.options.env!.TF_VAR_emulator_lambda_removed!),
      JSON.parse(
        readFileSync(join(ROOT, EmulatorRuntimeEnvironment.FILE), 'utf8'),
      ).removed,
    );
    assert.equal(lambda.AWS_REGION, undefined);
    assert.equal(lambda.AWS_ACCESS_KEY_ID, undefined);
    assert.equal(lambda.DB_AUTH, 'iam');
    assert.equal(lambda.AWS_ENDPOINT_URL_SQS, 'http://localstack:4566');
    assert.equal(JSON.parse(lambda.DB_INSTANCES).main.primary.host, 'postgres');
  });

  it('serves the public routes of a Lambda API through its function URL and its internal calls from a container', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    deploy.run();

    const lines = commands.lines();
    assert.ok(
      lines.some((line) =>
        line.includes(
          'create-function-url-config --function-name node-template-dev-tasks-api --auth-type NONE',
        ),
      ),
    );
    const runs = lines.filter((line) =>
      line.startsWith('docker run -d --name'),
    );
    assert.ok(
      runs.some((line) => line.includes('--name nt-emulator-tasks-worker ')),
    );
    assert.ok(runs.some((line) => line.includes('--name nt-emulator-tasks ')));
    assert.ok(
      runs.some((line) => line.includes('--name nt-emulator-billing ')),
    );
    const config = readFileSync(join(workDir, 'gateway.conf'), 'utf8');
    assert.match(
      config,
      /location ~ \^\/v1\/tasks\(\/\|\$\) \{\n {6}proxy_pass http:\/\/localstack:4566;\n {6}proxy_set_header Host abc123\.lambda-url\.us-east-1\.localstack:4566;/,
    );
    const runtimeTimeout = Number(
      /LAMBDA_RUNTIME_ENVIRONMENT_TIMEOUT: '(\d+)'/.exec(
        readFileSync(join(ROOT, EmulatorStack.FULL_COMPOSE), 'utf8'),
      )![1],
    );
    const readTimeout = Number(
      /proxy_set_header Connection '';\n {6}proxy_read_timeout (\d+)s;/.exec(
        config,
      )?.[1],
    );
    assert.ok(readTimeout > runtimeTimeout);
    assert.match(config, /proxy_pass http:\/\/billing:3000;/);
    assert.ok(
      runs.some((line) =>
        line.includes(
          `-v ${join(workDir, 'gateway.conf')}:/etc/nginx/nginx.conf:ro`,
        ),
      ),
    );
  });

  it('sends a forged Lattice identity through the gateway, the function URL and every container port after the suite', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const probes = commands
      .lines()
      .filter((line) => line.includes('x-amzn-lattice-identity'));
    assert.ok(
      probes.some((line) =>
        line.endsWith(
          'http://nt-emulator-gateway:8080/internal/operations/tasks.tasks.list-changes.v1',
        ),
      ),
    );
    assert.ok(
      probes.some(
        (line) =>
          line.includes('Host: abc123.lambda-url.us-east-1.localstack:4566') &&
          line.endsWith(
            'http://localstack:4566/internal/operations/tasks.tasks.list-changes.v1',
          ),
      ),
    );
    for (const service of SERVICES) {
      assert.ok(
        probes.some((line) =>
          line.endsWith(
            `http://${service}:3000/internal/operations/tasks.tasks.list-changes.v1`,
          ),
        ),
        service,
      );
    }
    assert.ok(
      commands.index('jest --config') <
        commands.index('x-amzn-lattice-identity'),
    );
  });

  it('probes TLS on the primary, the replica and every cluster node after the forged identity', () => {
    const commands = new FakeCommands();
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    for (const host of ['postgres', 'postgres-replica']) {
      for (const mode of ['disable', 'verify-full']) {
        assert.ok(
          commands
            .lines()
            .some(
              (line) =>
                line.includes(`host=${host} `) &&
                line.includes(`sslmode=${mode}`),
            ),
          `${host} ${mode}`,
        );
      }
    }
    for (const node of [
      'valkey-cluster-1',
      'valkey-cluster-2',
      'valkey-cluster-3',
    ]) {
      assert.equal(
        commands
          .lines()
          .filter((line) => line.includes(`-h ${node} -p 6379 ping`)).length,
        2,
        node,
      );
    }
    assert.ok(
      commands.index('x-amzn-lattice-identity') <
        commands.index('sslmode=disable'),
    );
    assert.ok(
      lines.some((line) => line.includes('refuse a connection without TLS')),
    );
  });

  it('fails when a data store accepts a connection without TLS', () => {
    const commands = new FakeCommands({ plainAccepted: true });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);
    assert.ok(
      lines.some((line) =>
        line.includes('postgres-replica accepted a connection without TLS'),
      ),
    );
    assert.ok(
      lines.some((line) =>
        line.includes('valkey-cluster-3 answered a PING without TLS'),
      ),
    );
  });

  it('mounts the emulator CA where NODE_EXTRA_CA_CERTS points in every service and one-off container', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const mount = `-v ${join(workDir, 'tls', 'ca.pem')}:/emulator/tls/ca.pem:ro`;
    const containers = commands
      .lines()
      .filter(
        (line) =>
          / run (-d|--rm) /.test(line) &&
          line.includes('--env-file') &&
          !line.includes('nt-emulator-gateway'),
      );
    assert.ok(containers.length > SERVICES.length);
    for (const line of containers) assert.ok(line.includes(mount), line);
  });

  it('records the AWS calls of every stack apply and destroy in the actions file, with the provider log at debug', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const recorded = JSON.parse(
      readFileSync(join(workDir, 'deploy-actions.json'), 'utf8'),
    ).recorded;
    assert.deepEqual(recorded.global, {
      apply: ['CloudWatch Logs/CreateLogGroup', 'S3/CreateBucket'],
      destroy: ['S3/DeleteBucket'],
    });
    assert.deepEqual(Object.keys(recorded), [
      'data',
      'edge',
      'global',
      'messaging',
      'network',
      'platform',
      'service',
      'service-base',
    ]);
    const call = commands.calls.find((item) =>
      item.line.includes('deploy-aws.sh apply global'),
    )!;
    assert.equal(call.options.env!.TF_LOG_PROVIDER, 'DEBUG');
    assert.equal(existsSync(call.options.env!.TF_LOG_PATH!), false);
  });

  it('keeps the calls of a failed run in the work folder, never in the actions file', () => {
    const commands = new FakeCommands({ failing: ['jest --config'] });
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.equal(existsSync(join(workDir, 'deploy-actions.json')), false);
    assert.ok(
      JSON.parse(
        readFileSync(join(workDir, 'actions', 'recorded.json'), 'utf8'),
      ).recorded.global.apply.includes('S3/CreateBucket'),
    );
  });

  it('runs a Lattice probe of tasks with its own env file and sends it the forged identity on both ports', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    assert.ok(
      commands
        .lines()
        .some(
          (line) =>
            line.includes('--name nt-emulator-tasks-lattice') &&
            line.includes('--network-alias tasks-lattice') &&
            line.includes(
              `--env-file ${join(workDir, 'env', 'tasks-lattice.env')}`,
            ),
        ),
    );
    const probes = commands
      .lines()
      .filter((line) => line.includes('x-amzn-lattice-identity'));
    for (const port of [3000, 3001]) {
      assert.ok(
        probes.some((line) =>
          line.endsWith(
            `http://tasks-lattice:${port}/internal/operations/tasks.tasks.list-changes.v1`,
          ),
        ),
        String(port),
      );
    }
  });

  it('fails when the Lattice target port of the probe refuses the caller identity', () => {
    const commands = new FakeCommands({ latticeAnswer: '401' });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /the Lattice target port of tasks-lattice answered 401/.test(line),
      ),
    );
  });

  it('fails when a public entry answers a forged Lattice identity from a handler', () => {
    const commands = new FakeCommands({ forgedAnswer: '200' });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /a forged Lattice identity through the gateway answered 200, not 404/.test(
          line,
        ),
      ),
    );
  });

  it('starts OpenObserve with the root login of the deployed secret and requires a traces stream after the suite', () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const up = commands.calls.find((call) =>
      call.line.endsWith(' up -d openobserve'),
    )!;
    assert.equal(
      up.options.env!.EMULATOR_OPENOBSERVE_EMAIL,
      'observability@example.com',
    );
    assert.equal(
      up.options.env!.EMULATOR_OPENOBSERVE_PASSWORD,
      'from-the-root-secret',
    );
    const traces = commands.index('/api/default/streams?type=traces');
    assert.ok(commands.index('jest --config') < traces);
    assert.ok(
      commands.index(' up -d openobserve') <
        commands.index('docker run -d --name nt-emulator-billing'),
    );
  });

  it('fails without traces in OpenObserve', () => {
    const commands = new FakeCommands({ failing: ['streams?type=traces'] });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.ok(
      lines.some((line) =>
        /a traces stream in OpenObserve was not ready/.test(line),
      ),
    );
  });

  it("gives the suite the gateway, the inbox domain of the platform stack and Moto's sent emails as its mailbox, and writes no secret", () => {
    const commands = new FakeCommands();
    const { deploy } = deployWith(commands);

    deploy.run();

    const suite = commands.calls.find((call) =>
      call.line.includes('jest --config'),
    )!;
    assert.equal(suite.options.env!.SMOKE_BASE_URL, 'http://127.0.0.1:18580');
    assert.equal(suite.options.env!.SMOKE_MAILBOX, 'moto-ses');
    assert.equal(suite.options.env!.SMOKE_MOTO_URL, MOTO_URL);
    assert.equal(suite.options.env!.SMOKE_INBOX_QUEUE_URL, undefined);
    assert.equal(
      suite.options.env!.SMOKE_EMAIL_DOMAIN,
      'smoke-inbox.dev.example.com',
    );
    assert.ok(
      !commands.lines().some((line) => line.includes('put-secret-value')),
    );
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
        assert.equal(env.AWS_ACCESS_KEY_ID, '000000000000');
        assert.match(env.AWS_ENDPOINT_URL_SQS!, /^http:\/\/127\.0\.0\.1:/);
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
    assert.ok(!lines.some((line) => line.startsWith('docker rmi nginx')));
    assert.ok(
      lines.some((line) =>
        line.endsWith(
          `compose -p nt-emulator -f ${join(ROOT, EmulatorStack.COMPOSE)} -f ${join(ROOT, EmulatorStack.FULL_COMPOSE)} down -v`,
        ),
      ),
    );
    assert.ok(lines.every((line) => !/\bprune\b/.test(line)));
  });

  it('keeps the last log lines of every service container when it fails, before it removes them', () => {
    const commands = new FakeCommands({ failing: ['seed.mjs'] });
    const { deploy, workDir } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    const logs = commands.index('logs --tail 400 nt-emulator-tasks');
    assert.ok(
      logs > 0 && logs < commands.index('rm -f nt-emulator-billing', logs),
    );
    assert.ok(
      readdirSync(join(workDir, 'logs')).includes(
        'nt-emulator-tasks-worker.log',
      ),
    );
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

  it('refuses to run on the light profile', () => {
    const commands = new FakeCommands();
    const { deploy, lines } = deployWith(commands, {
      profile: EmulatorStack.LIGHT,
    });

    assert.equal(deploy.run(), 1);

    assert.ok(lines.some((line) => /runs on the full profile/.test(line)));
    assert.equal(commands.index('deploy-aws.sh'), -1);
  });
  const PLUGIN_TIMEOUT = `Error: ${TerraformPluginRetry.MESSAGE}`;
  const runsOf = (commands: FakeCommands, fragment: string): number =>
    commands.lines().filter((line) => line.endsWith(fragment)).length;

  it('runs a deploy-aws.sh command again after Terraform timed out starting a provider plugin, and goes on', () => {
    const commands = new FakeCommands({
      errors: [
        {
          pattern: 'deploy-aws.sh plan edge',
          message: PLUGIN_TIMEOUT,
          times: 1,
        },
      ],
    });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 0);

    const baseline = new FakeCommands();
    deployWith(baseline).deploy.run();
    assert.equal(
      runsOf(commands, 'deploy-aws.sh plan edge'),
      runsOf(baseline, 'deploy-aws.sh plan edge') + 1,
    );
    assert.ok(
      lines.includes(
        `deploy-aws.sh plan edge failed with "${TerraformPluginRetry.MESSAGE}" (run 1 of 3); running it again.`,
      ),
    );
  });

  it('stops after three runs that each timed out starting a provider plugin, and says so', () => {
    const commands = new FakeCommands({
      errors: [
        {
          pattern: 'deploy-aws.sh plan edge',
          message: PLUGIN_TIMEOUT,
          times: Infinity,
        },
      ],
    });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.equal(runsOf(commands, 'deploy-aws.sh plan edge'), 3);
    assert.equal(commands.index('deploy-aws.sh apply edge'), -1);
    assert.ok(
      lines.includes(
        `Simulated deploy failed: deploy-aws.sh plan edge exited 1: Terraform failed with "${TerraformPluginRetry.MESSAGE}" on all 3 runs`,
      ),
    );
  });

  it('stops at once, without another run, when deploy-aws.sh fails with any other error', () => {
    const commands = new FakeCommands({
      errors: [
        {
          pattern: 'deploy-aws.sh plan edge',
          message: 'Error: Error acquiring the state lock',
          times: Infinity,
        },
      ],
    });
    const { deploy, lines } = deployWith(commands);

    assert.equal(deploy.run(), 1);

    assert.equal(runsOf(commands, 'deploy-aws.sh plan edge'), 1);
    assert.ok(
      lines.includes(
        'Simulated deploy failed: deploy-aws.sh plan edge exited 1',
      ),
    );
    assert.ok(!lines.some((line) => line.includes('running it again')));
  });

  it('shares one provider plugin cache across every deploy-aws.sh run and copies the error output of each run to a transcript', () => {
    const commands = new FakeCommands();
    const { deploy, workDir } = deployWith(commands);

    deploy.run();

    const runs = commands.calls.filter((call) =>
      call.line.includes('deploy-aws.sh'),
    );
    assert.ok(runs.length > 0);
    for (const run of runs) {
      assert.equal(
        run.options.env!.TF_PLUGIN_CACHE_DIR,
        join(workDir, SimulatedDeploy.PLUGIN_CACHE),
      );
      assert.equal(
        run.options.transcript,
        join(workDir, 'actions', 'dev.transcript.log'),
      );
    }
    assert.ok(existsSync(join(workDir, SimulatedDeploy.PLUGIN_CACHE)));
  });
});

describe('EmulatorRuntimeEnvironment', () => {
  const runtime = new EmulatorRuntimeEnvironment({
    root: ROOT,
    endpoints: new EmulatorEndpoints(ROOT),
    internalSecret: 'emulator-hmac',
    services: ['identity', 'tasks'],
    database: DATABASE,
  });

  it('keeps the roles and the IAM database authentication and points the endpoints at the emulator network', () => {
    const values = runtime.forService('tasks', environmentOf('tasks'), {
      TASKS_SECRET: 'from-secrets-manager',
    });

    assert.equal(values.MESSAGING_NAME_PREFIX, 'node-template-dev');
    assert.equal(values.TASKS_SECRET, 'from-secrets-manager');
    assert.equal(values.DB_AUTH, 'iam');
    assert.equal(values.DB_USER, 'tasks_app');
    assert.equal(values.DB_READER_USER, 'tasks_reader');
    assert.equal(values.DB_SSL, 'true');
    assert.equal(values.NODE_EXTRA_CA_CERTS, '/emulator/tls/ca.pem');
    assert.equal(values.DB_PASSWORD, undefined);
    assert.deepEqual(JSON.parse(values.DB_INSTANCES), {
      main: {
        primary: { host: 'postgres', port: 5432 },
        replicas: [{ host: 'postgres-replica', port: 5432 }],
      },
    });
    assert.equal(
      values.OTEL_EXPORTER_OTLP_ENDPOINT,
      'http://openobserve:5080/api/default',
    );
    assert.equal(values.INTERNAL_API_SIGNER, 'hmac');
    assert.deepEqual(JSON.parse(values.INTERNAL_API_BASE_URLS), {
      identity: 'http://identity:3000',
      tasks: 'http://tasks:3000',
    });
    assert.equal(values.AWS_ENDPOINT_URL_SQS, 'http://localstack:4566');
    assert.equal(values.AWS_ENDPOINT_URL, undefined);
    assert.equal(values.VALKEY_TLS, 'true');
    assert.equal(values.VALKEY_USER, undefined);
  });

  it('runs the services on the Valkey cluster that stands for the serverless cache, as service-base sets it', () => {
    const override = readFileSync(
      join(
        ROOT,
        'backend/infra/emulator/terraform/modules/valkey/emulator_override.tf',
      ),
      'utf8',
    );
    const settings = JSON.parse(
      readFileSync(join(ROOT, 'backend/infra/emulator/runtime.json'), 'utf8'),
    );

    assert.match(
      override,
      /output "endpoint" \{\n {2}value = "valkey-cluster-1"\n\}/,
    );
    for (const name of ['VALKEY_HOST', 'VALKEY_PORT', 'VALKEY_CLUSTER']) {
      assert.equal(settings.environment[name], undefined, name);
      assert.ok(!settings.removed.includes(name), name);
    }
  });

  it('keeps TLS to PostgreSQL and Valkey as service-base sets it and only trusts the emulator CA instead', () => {
    const settings = JSON.parse(
      readFileSync(join(ROOT, 'backend/infra/emulator/runtime.json'), 'utf8'),
    );
    const override = readFileSync(
      join(
        ROOT,
        'backend/infra/emulator/terraform/modules/valkey/emulator_override.tf',
      ),
      'utf8',
    );

    for (const name of ['DB_SSL', 'VALKEY_TLS']) {
      assert.equal(settings.environment[name], undefined, name);
      assert.ok(!settings.removed.includes(name), name);
    }
    assert.equal(
      settings.environment.NODE_EXTRA_CA_CERTS,
      EmulatorCertificates.containerCa(),
    );
    assert.match(override, /output "tls" \{\n {2}value = true\n\}/);
  });

  it('fails on a database endpoint the data stack does not output', () => {
    assert.throws(
      () =>
        runtime.forService('tasks', {
          DB_INSTANCES: JSON.stringify({
            main: { primary: { host: 'elsewhere.example', port: 5432 } },
          }),
        }),
      /elsewhere\.example, which the data stack does not output/,
    );
  });

  it('gives the Lambda functions the same settings without the names Lambda reserves', () => {
    const values = runtime.forLambda('tasks', {
      ...environmentOf('tasks'),
      SECRETS_MAP: '{}',
    });

    for (const name of EmulatorRuntimeEnvironment.LAMBDA_RESERVED) {
      assert.equal(values[name], undefined);
    }
    assert.equal(values.SECRETS_MAP, '{}');
    assert.equal(values.DB_SSL, 'true');
    assert.equal(values.NODE_EXTRA_CA_CERTS, '/emulator/tls/ca.pem');
  });

  it('gives the Lattice probe the deployed internal call settings and a Lattice target port', () => {
    const values = runtime.forLatticeProbe(environmentOf('tasks'), {});

    assert.equal(values.INTERNAL_API_AUTH, 'iam');
    assert.equal(values.INTERNAL_API_ROLE_PREFIX, 'node-template-dev');
    assert.equal(values.LATTICE_PORT, '3001');
    assert.equal(values.INTERNAL_API_SIGNER, 'hmac');
    assert.equal(values.DB_SSL, 'true');
  });

  it('fails when the service-base outputs no setting the Lattice probe keeps', () => {
    const { INTERNAL_API_ROLE_PREFIX: _dropped, ...environment } =
      environmentOf('tasks');

    assert.throws(
      () => runtime.forLatticeProbe(environment, {}),
      /outputs no INTERNAL_API_ROLE_PREFIX for the Lattice probe/,
    );
  });

  it('gives every kept or set variable of the Lattice probe its reason', () => {
    const probe = runtime.settings.latticeProbe;

    assert.deepEqual(
      Object.keys(probe.reasons).sort(),
      [...probe.kept, ...Object.keys(probe.environment)].sort(),
    );
  });

  it('gives every values folder the Lambda consumer changes, and the table it reads, its reason', () => {
    const consumer = runtime.settings.lambdaConsumer!;

    assert.deepEqual(
      Object.keys(consumer.reasons).sort(),
      [...Object.keys(consumer.tfvars), 'handled'].sort(),
    );
  });

  it('gives every changed or removed variable, host and stack value its reason', () => {
    const keys = [
      ...Object.keys(runtime.settings.environment),
      ...runtime.settings.removed,
      ...Object.keys(runtime.settings.hosts),
      ...Object.values(runtime.settings.terraform).flatMap((stacks) =>
        Object.values(stacks).flatMap((values) => Object.keys(values)),
      ),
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

describe('TfvarsOverride', () => {
  const VALUES = `service_name = "billing"

# Workers.
workers = {
  usage    = { queue = "billing-usage" }
  identity = { queue = "billing-identity", note = "a } inside" }
}

secrets = {}
`;

  it('replaces an attribute whole, its object value included', () => {
    const text = TfvarsOverride.apply(VALUES, {
      workers: '{\n  usage = { queue = "billing-usage" }\n}',
    });

    assert.equal(
      text,
      `service_name = "billing"

# Workers.
workers = {
  usage = { queue = "billing-usage" }
}

secrets = {}
`,
    );
  });

  it('appends an attribute the file does not set', () => {
    assert.match(
      TfvarsOverride.apply(VALUES, { consumers: '{}' }),
      /secrets = \{\}\n\nconsumers = \{\}\n$/,
    );
  });

  it('replaces a one-line value up to the end of its line', () => {
    assert.match(
      TfvarsOverride.apply(VALUES, { service_name: '"other"' }),
      /^service_name = "other"\n\n# Workers\./,
    );
  });

  it('fails on a value that never closes', () => {
    assert.throws(
      () => TfvarsOverride.apply('workers = {\n  a = 1\n', { workers: '{}' }),
      /never closes/,
    );
  });
});
