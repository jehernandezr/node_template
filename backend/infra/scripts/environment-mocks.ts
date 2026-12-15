import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { PlatformPiece } from './known-gaps.ts';
import { ServiceName } from './service-name.ts';
import { TfvarsValues } from './tfvars-values.ts';

const ACCOUNT = '123456789012';
const REGION = 'us-east-1';
const PREFIX = 'nt-env';
const SES_QUEUE = 'ses-events';
const MOCKED_SECRET = 'SERVICE_BASE_SECRET';
const DB_CONNECT_BASE = `arn:aws:rds-db:${REGION}:${ACCOUNT}:dbuser`;

const STACK = Object.freeze({
  network: 'network',
  platform: 'platform',
  data: 'data',
  messaging: 'messaging',
  serviceBase: 'service_base',
  service: 'service',
  serviceStates: 'service_states',
});

const RUNTIME = Object.freeze({
  fargate: 'fargate',
  lambda: 'lambda',
});

/** A component entry of a service tfvars map, such as one worker or one consumer. */
type ComponentValues = { queue?: string | null } | null;

/** The tfvars values EnvironmentMocks reads from the platform, data and service stacks; null when a file leaves one out. */
type StackValues = {
  services?: string[] | null;
  lambda_api_services?: string[] | null;
  observability_enabled?: boolean | null;
  files_cors_allowed_origins?: string[] | null;
  ses_domain?: string | null;
  db_services?: Record<string, unknown> | null;
  valkey_services?: string[] | null;
  api?: { runtime: string } | null;
  realtime?: unknown;
  workers?: Record<string, ComponentValues> | null;
  consumers?: Record<string, ComponentValues> | null;
};

/** A topic or queue of topology.json. */
type TopologyEntry = {
  name: string;
  fifo?: boolean;
  producers?: string[];
  consumer?: string;
};

/** The topics and queues of topology.json. */
type Topology = { topics: TopologyEntry[]; queues: TopologyEntry[] };

/** The outputs of a service-base stack: its components, the shared environment and secrets, and the rest. */
export type ServiceBaseOutputs = {
  components: Record<string, { environment: Record<string, string> }>;
  fargate_environment: Record<string, string>;
  lambda_environment: Record<string, string>;
  fargate_secrets: Record<string, string>;
  [output: string]: unknown;
};

/** A queue of the messaging stack. */
type MessagingQueue = { name: string; fifo?: boolean };

/**
 * Outputs of the network, platform, data, messaging, service-base and service stacks as the real values of one environment would produce them, for the environment tests of the stacks that read them through remote state. What exists follows the environment's tfvars and topology.json; identifiers are fixed fakes. Mirrors the null and presence rules of each stack's outputs.tf.
 */
export class EnvironmentMocks {
  /** Folder of a stack's environment tests, relative to the stack. */
  static readonly ENVIRONMENT_TESTS = join('tests', 'environment');

  static #VARIABLES: Readonly<Record<string, string[]>> = Object.freeze({
    [STACK.platform]: [
      'services',
      'lambda_api_services',
      'observability_enabled',
      'files_cors_allowed_origins',
      'ses_domain',
    ],
    [STACK.data]: ['db_services', 'valkey_services'],
    [STACK.service]: ['api', 'realtime', 'workers', 'consumers'],
  });

  #terraformRoot: string;
  #environment: string;
  #service: string | undefined;
  #present: Set<string>;
  #tfvars: TfvarsValues;
  #read = new Map<string, StackValues>();

  /**
   * @param terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param environment Environment whose tfvars the outputs follow.
   * @param service Folder of the service whose service-base and service outputs serviceBase() and service() build.
   * @param present PlatformPiece values that exist whatever the platform tfvars say.
   * @param tfvars Reads the tfvars values through Terraform.
   */
  constructor(
    terraformRoot: string,
    environment: string,
    service: string | undefined = undefined,
    present: string[] = [],
    tfvars: TfvarsValues = new TfvarsValues(),
  ) {
    this.#terraformRoot = terraformRoot;
    this.#environment = environment;
    this.#service = service;
    this.#present = new Set(present);
    this.#tfvars = tfvars;
  }

  /**
   * Outputs of the network stack.
   * @returns vpc_id and private_subnet_ids.
   */
  network() {
    return {
      vpc_id: 'vpc-0123456789abcdef0',
      private_subnet_ids: [
        'subnet-0123456789abcdef0',
        'subnet-0123456789abcdef1',
      ],
    };
  }

  /**
   * Outputs of the platform stack: OpenObserve, the files bucket and SES exist only when the environment's platform tfvars enable them, or SES when the constructor names it present; each service of its services list has a VPC Lattice service, and each of lambda_api_services an API function.
   * @returns The outputs, with null for what the tfvars do not create.
   */
  platform() {
    const values = this.#values(STACK.platform);
    const arn = (service: string, resource: string): string =>
      `arn:aws:${service}:${REGION}:${ACCOUNT}:${resource}`;
    const services = values.services ?? [];
    const perService = <T>(value: (service: string) => T): Record<string, T> =>
      Object.fromEntries(services.map((service) => [service, value(service)]));
    return {
      alarm_topic_arn: arn('sns', `${PREFIX}-alarms`),
      ecs_cluster: {
        arn: arn('ecs', `cluster/${PREFIX}`),
        name: PREFIX,
        kms_key_arn: arn('kms', 'key/ecs'),
      },
      compute_logs_kms_key_arn: arn('kms', 'key/compute-logs'),
      observability:
        values.observability_enabled !== false
          ? {
              otlp_endpoint: `http://openobserve.${PREFIX}.internal:5080/api/default`,
              otlp_headers_value_from: arn(
                'secretsmanager',
                `secret:${PREFIX}-openobserve-root-AbCdEf:OTLP_HEADERS::`,
              ),
              kms_key_arn: arn('kms', 'key/observability'),
              alb_security_group_id: 'sg-0observability',
              alb_port: 5080,
              console_url: `http://openobserve.${PREFIX}.internal:5080`,
              service_name: 'openobserve',
            }
          : null,
      http_api: {
        id: 'abc123',
        execution_arn: arn('execute-api', 'abc123'),
        endpoint_host: `abc123.execute-api.${REGION}.amazonaws.com`,
        authorizer_id: 'auth01',
        origin_verify_secret_arn: arn(
          'secretsmanager',
          `secret:${PREFIX}-api/origin-verify-AbCdEf`,
        ),
        origin_verify_kms_arn: arn('kms', 'key/api'),
        vpc_link_id: 'vl-0123',
      },
      api_alb: {
        listener_arn: arn(
          'elasticloadbalancing',
          `listener/app/${PREFIX}-api/1/2`,
        ),
        security_group_id: 'sg-0api',
        arn_suffix: `app/${PREFIX}-api/1`,
      },
      realtime_alb: {
        listener_arn: arn(
          'elasticloadbalancing',
          `listener/app/${PREFIX}-rt/1/3`,
        ),
        security_group_id: 'sg-0rt',
        dns_name: 'rt.example.test',
        zone_id: 'Z1',
        origin_host: 'realtime-us.example.test',
      },
      files_bucket:
        (values.files_cors_allowed_origins ?? []).length > 0
          ? {
              name: `${PREFIX}-files-${ACCOUNT}`,
              arn: `arn:aws:s3:::${PREFIX}-files-${ACCOUNT}`,
              kms_key_arn: arn('kms', 'key/files'),
              read_write_policy_json: EnvironmentMocks.#emptyPolicy(),
            }
          : null,
      lattice: {
        service_network_id: 'sn-0123456789abcdef0',
        ecs_infrastructure_role: `arn:aws:iam::${ACCOUNT}:role/${PREFIX}-ecs-lattice`,
      },
      internal_service_urls: perService(
        (service) =>
          `https://${PREFIX}-${service}-0a1b2c.7d67968.vpc-lattice-svcs.${REGION}.on.aws`,
      ),
      internal_services: perService((service) => ({
        id: `svc-0${service.replaceAll('-', '')}`,
        arn: arn('vpc-lattice', `service/svc-0${service.replaceAll('-', '')}`),
        listener_id: `listener-0${service.replaceAll('-', '')}`,
      })),
      internal_api_functions: Object.fromEntries(
        (values.lambda_api_services ?? []).map((service) => [
          service,
          {
            name: `${PREFIX}-${service}-api`,
            arn: arn('lambda', `function:${PREFIX}-${service}-api`),
          },
        ]),
      ),
      ses: this.#sesEnabled()
        ? {
            events_topic_arn: arn('sns', `${PREFIX}-ses-events`),
            events_kms_key_arn: arn('kms', 'key/ses'),
            send_policy_json: EnvironmentMocks.#emptyPolicy(),
            configuration_set_names: [`${PREFIX}-default`],
          }
        : null,
    };
  }

  /**
   * Outputs of the data stack for the services of the environment's data tfvars (db_services and valkey_services).
   * @returns The database endpoints, each service's databases, roles and rds-db:connect resources, and Valkey.
   */
  data() {
    const values = this.#values(STACK.data);
    const databases = Object.keys(values.db_services ?? {});
    const valkey = values.valkey_services ?? [];
    const perService = <T>(
      services: string[],
      value: (service: string) => T,
    ): Record<string, T> =>
      Object.fromEntries(services.map((service) => [service, value(service)]));
    return {
      clients_security_group_id: 'sg-0clients',
      db: {
        proxy_endpoint: `${PREFIX}-proxy.proxy-x.${REGION}.rds.amazonaws.com`,
        reader_endpoints: [
          `${PREFIX}-postgres-replica-1.x.${REGION}.rds.amazonaws.com`,
        ],
        port: 5432,
        kms_key_arn: `arn:aws:kms:${REGION}:${ACCOUNT}:key/rds`,
      },
      db_secret_arns: Object.fromEntries(
        databases.flatMap((service) =>
          [`${service}_owner`, `${service}_app`].map((role) => [
            role,
            `arn:aws:secretsmanager:${REGION}:${ACCOUNT}:secret:${PREFIX}/db/${role}-AbCdEf`,
          ]),
        ),
      ),
      db_roles: perService(databases, (service) => ({
        owner: `${service}_owner`,
        app: `${service}_app`,
        reader: `${service}_reader`,
      })),
      db_connect_arns: perService(databases, (service) => ({
        app: [`${DB_CONNECT_BASE}:prx-0123456789abcdef0/${service}_app`],
        owner: [`${DB_CONNECT_BASE}:prx-0123456789abcdef0/${service}_owner`],
        reader: [`${DB_CONNECT_BASE}:db-REPLICA1/${service}_reader`],
      })),
      service_databases: perService(databases, (service) => ({
        shards: [`${service}_shard_0`],
        catalog: `${service}_catalog`,
      })),
      valkey: {
        endpoint: `${PREFIX}-valkey.serverless.use1.cache.amazonaws.com`,
        cache_name: `${PREFIX}-valkey`,
        port: 6379,
        user_names: perService(valkey, (service) => `${PREFIX}-${service}`),
        connect_resource_arns: perService(valkey, () => [
          `arn:aws:elasticache:${REGION}:${ACCOUNT}:serverlesscache:${PREFIX}-valkey`,
        ]),
      },
    };
  }

  /**
   * Outputs of the messaging stack: every topic and queue of topology.json, the ses-events queue when the platform has SES, and each service's access from the producers and consumer of the topology.
   * @returns Topic and queue identifiers and service_access.
   */
  messaging() {
    const topology: Topology = JSON.parse(
      readFileSync(join(this.#terraformRoot, 'topology.json'), 'utf8'),
    );
    const queues: MessagingQueue[] = [
      ...topology.queues.map((queue) => ({
        name: queue.name,
        fifo: queue.fifo,
      })),
      ...(this.#sesEnabled() ? [{ name: SES_QUEUE, fifo: false }] : []),
    ];
    const queueName = (queue: MessagingQueue): string =>
      `${PREFIX}-${queue.name}${queue.fifo ? '.fifo' : ''}`;
    const byQueue = (
      value: (queue: MessagingQueue) => string,
    ): Record<string, string> =>
      Object.fromEntries(queues.map((queue) => [queue.name, value(queue)]));
    const producersOf = (entry: TopologyEntry): string[] =>
      entry.producers ?? [];
    const services = [
      ...new Set([
        ...topology.topics.flatMap(producersOf),
        ...topology.queues.flatMap(producersOf),
        ...topology.queues
          .map((queue) => queue.consumer)
          .filter((consumer): consumer is string => Boolean(consumer)),
      ]),
    ].sort();
    const namesWhere = (
      entries: TopologyEntry[],
      test: (entry: TopologyEntry) => boolean,
    ): string[] =>
      entries
        .filter(test)
        .map((entry) => entry.name)
        .sort();
    return {
      name_prefix: PREFIX,
      kms_key_arn: `arn:aws:kms:${REGION}:${ACCOUNT}:key/messaging`,
      topic_arns: Object.fromEntries(
        topology.topics.map((topic) => [
          topic.name,
          `arn:aws:sns:${REGION}:${ACCOUNT}:${PREFIX}-${topic.name}${topic.fifo ? '.fifo' : ''}`,
        ]),
      ),
      queue_arns: byQueue(
        (queue) => `arn:aws:sqs:${REGION}:${ACCOUNT}:${queueName(queue)}`,
      ),
      queue_urls: byQueue(
        (queue) =>
          `https://sqs.${REGION}.amazonaws.com/${ACCOUNT}/${queueName(queue)}`,
      ),
      queue_names: byQueue(queueName),
      service_access: Object.fromEntries(
        services.map((service) => [
          service,
          {
            publish_topics: namesWhere(topology.topics, (topic) =>
              producersOf(topic).includes(service),
            ),
            send_queues: namesWhere(topology.queues, (queue) =>
              producersOf(queue).includes(service),
            ),
            consume_queues: namesWhere(
              topology.queues,
              (queue) => queue.consumer === service,
            ),
          },
        ]),
      ),
    };
  }

  /**
   * Outputs of the service's service-base stack: one component per api, realtime, worker and consumer of its base/terraform.tfvars, plus the one-off and migrate tasks, with the runtime and queue set there.
   * @returns service_name, service_applied, components and the shared environment, secrets and keys.
   */
  serviceBase() {
    const name = this.#service!;
    const service = new ServiceName(name).terraform;
    const values = this.#values(`services/${name}/base`);
    const queueUrls = this.messaging().queue_urls;
    const component = (
      key: string,
      componentName: string,
      runtime: string,
      queue: string | null = null,
    ): [
      string,
      { environment: Record<string, string>; [field: string]: unknown },
    ] => {
      const fargate = runtime === RUNTIME.fargate;
      const role = `arn:aws:iam::${ACCOUNT}:role/${PREFIX}-${componentName}`;
      return [
        key,
        {
          name: componentName,
          runtime,
          queue,
          role_arn: fargate ? `${role}-task` : role,
          role_name: `${PREFIX}-${componentName}${fargate ? '-task' : ''}`,
          execution_role_arn: fargate ? `${role}-execution` : null,
          log_group_name: fargate
            ? `/ecs/${PREFIX}/${componentName}`
            : `/aws/lambda/${PREFIX}-${componentName}`,
          security_group_id: `sg-0${componentName.replaceAll('-', '')}`,
          environment:
            queue === null
              ? {}
              : {
                  QUEUE_URL: queueUrls[queue],
                },
        },
      ];
    };
    const entries = (
      name: 'workers' | 'consumers',
    ): { name: string; queue: string | null }[] =>
      Object.entries(values[name] ?? {}).map(([key, value]) => ({
        name: key,
        queue: value?.queue ?? null,
      }));
    const keyed = (entry: { name: string }): string =>
      entry.name.replaceAll('_', '-');
    const shared = {
      SERVICE_NAME: service,
      DEPLOY_ENVIRONMENT: this.#environment,
    };
    const secrets = {
      [MOCKED_SECRET]: `arn:aws:secretsmanager:${REGION}:${ACCOUNT}:secret:${PREFIX}-${name}-mocked`,
    };
    return {
      service_name: service,
      service_applied: true,
      components: Object.fromEntries([
        ...(values.api !== null
          ? [component('api', `${name}-api`, values.api!.runtime)]
          : []),
        ...(values.realtime !== null
          ? [component('realtime', `${name}-rt`, RUNTIME.fargate)]
          : []),
        ...entries('workers').map((entry) =>
          component(
            `worker-${entry.name}`,
            `${name}-${keyed(entry)}`,
            RUNTIME.fargate,
            entry.queue,
          ),
        ),
        ...entries('consumers').map((entry) =>
          component(
            `consumer-${entry.name}`,
            `${name}-${keyed(entry)}`,
            RUNTIME.lambda,
            entry.queue,
          ),
        ),
        component('one-off', `${name}-one-off`, RUNTIME.fargate),
        component('migrate', `${name}-migrate`, RUNTIME.fargate),
      ]),
      fargate_environment: { ...shared, AWS_REGION: REGION },
      lambda_environment: {
        ...shared,
        SECRETS_MAP: JSON.stringify(secrets),
      },
      fargate_secrets: secrets,
      lambda_secret_arns: Object.values(secrets),
      kms_key_arn: `arn:aws:kms:${REGION}:${ACCOUNT}:key/compute-logs`,
      data_security_group_ids: ['sg-0clients'],
      enable_execute_command: false,
    };
  }

  /**
   * Outputs of the service's service stack as its last apply leaves them: its service_name and the keys of the components its terraform.tfvars runs.
   * @returns service_name and components, sorted.
   */
  service() {
    const values = this.#values(`services/${this.#service}`);
    return {
      service_name: new ServiceName(this.#service!).terraform,
      components: [
        ...(['api', 'realtime'] as const).filter((key) => values[key] !== null),
        ...Object.keys(values.workers ?? {}).map((key) => `worker-${key}`),
        ...Object.keys(values.consumers ?? {}).map((key) => `consumer-${key}`),
      ].sort(),
    };
  }

  /**
   * Keys of the service-base and service states of the service in the state bucket, as both exist after their first applies.
   * @returns The state keys.
   */
  serviceStates(): string[] {
    return [
      `${REGION}/services/${this.#service}/base/terraform.tfstate`,
      `${REGION}/services/${this.#service}/terraform.tfstate`,
    ];
  }

  /**
   * override_data blocks that give each named remote state these outputs, and for service_states the listing of the service states in the state bucket.
   * @param stacks Names of the data.terraform_remote_state blocks to override (network, platform, data, messaging, service_base or service) or service_states.
   * @returns HCL for a .tftest.hcl file.
   */
  overrides(stacks: string[]): string {
    const outputs: Record<string, () => object> = {
      [STACK.network]: () => this.network(),
      [STACK.platform]: () => this.platform(),
      [STACK.data]: () => this.data(),
      [STACK.messaging]: () => this.messaging(),
      [STACK.serviceBase]: () => this.serviceBase(),
      [STACK.service]: () => this.service(),
    };
    return stacks
      .map((stack) =>
        (stack === STACK.serviceStates
          ? [
              'override_data {',
              '  target = data.aws_s3_objects.service_states',
              `  values = { keys = ${JSON.stringify(this.serviceStates())} }`,
              '}',
              '',
            ]
          : [
              'override_data {',
              `  target = data.terraform_remote_state.${stack}`,
              `  values = { outputs = ${JSON.stringify(outputs[stack]())} }`,
              '}',
              '',
            ]
        ).join('\n'),
      )
      .join('\n');
  }

  /**
   * Copies the environment tests of a stack into `generated` with the `overrides` of `stacks` in front of each one,
   * for `terraform test -test-directory=<generated>`. Whatever `generated` held before is removed.
   * @param stackDir Folder of the stack.
   * @param stacks Remote states to override, as `overrides` takes them.
   * @param generated Folder that receives the tests, relative to the stack.
   */
  writeTests(stackDir: string, stacks: string[], generated: string): void {
    const overrides = this.overrides(stacks);
    const source = join(stackDir, EnvironmentMocks.ENVIRONMENT_TESTS);
    rmSync(join(stackDir, generated), { recursive: true, force: true });
    mkdirSync(join(stackDir, generated), { recursive: true });
    for (const file of readdirSync(source)) {
      if (!file.endsWith('.tftest.hcl')) continue;
      writeFileSync(
        join(stackDir, generated, file),
        `${overrides}\n${readFileSync(join(source, file), 'utf8')}`,
      );
    }
  }

  #sesEnabled(): boolean {
    return (
      this.#present.has(PlatformPiece.ses) ||
      this.#values(STACK.platform).ses_domain !== null
    );
  }

  #values(stack: string): StackValues {
    if (!this.#read.has(stack)) {
      const file = join(
        this.#terraformRoot,
        'environments',
        this.#environment,
        stack,
        'terraform.tfvars',
      );
      const names =
        EnvironmentMocks.#VARIABLES[
          stack.startsWith('services/') ? STACK.service : stack
        ];
      this.#read.set(
        stack,
        existsSync(file) && statSync(file).isFile()
          ? this.#tfvars.read<StackValues>(file, names)
          : Object.fromEntries(names.map((name) => [name, null])),
      );
    }
    return this.#read.get(stack)!;
  }

  static #emptyPolicy(): string {
    return JSON.stringify({ Version: '2012-10-17', Statement: [] });
  }
}
