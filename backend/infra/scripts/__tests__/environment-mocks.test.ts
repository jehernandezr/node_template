import assert from 'node:assert/strict';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { EnvironmentMocks } from '../environment-mocks.ts';
import { PlatformPiece } from '../known-gaps.ts';
import { TfvarsValues } from '../tfvars-values.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const TERRAFORM = resolve(ScriptRunner.scriptsDir, '../terraform');

/** A copy of the real topology and the dev tfvars whose platform and data values a test can rewrite. */
class MockedTerraform {
  root = mkdtempSync(join(tmpdir(), 'environment-mocks-'));

  constructor() {
    cpSync(join(TERRAFORM, 'topology.json'), join(this.root, 'topology.json'));
    cpSync(
      join(TERRAFORM, 'environments', 'dev'),
      join(this.root, 'environments', 'dev'),
      { recursive: true },
    );
  }

  write(stack: string, text: string): EnvironmentMocks {
    mkdirSync(join(this.root, 'environments', 'dev', stack), {
      recursive: true,
    });
    writeFileSync(
      join(this.root, 'environments', 'dev', stack, 'terraform.tfvars'),
      text,
    );
    return new EnvironmentMocks(this.root, 'dev');
  }

  remove() {
    rmSync(this.root, { recursive: true, force: true });
  }
}

/** A TfvarsValues double that records each read and answers null for every name. */
class RecordingTfvarsValues extends TfvarsValues {
  reads: { file: string; names: string[] }[] = [];

  override read<T extends Record<string, unknown>>(
    file: string,
    names: string[],
  ): T {
    this.reads.push({ file, names });
    return Object.fromEntries(names.map((name) => [name, null])) as T;
  }
}

const topology: {
  topics: { name: string; producers?: string[] }[];
  queues: { name: string; producers?: string[]; consumer: string }[];
} = JSON.parse(readFileSync(join(TERRAFORM, 'topology.json'), 'utf8'));

describe('EnvironmentMocks', () => {
  const terraform = new MockedTerraform();
  after(() => terraform.remove());

  it('mocks no SES or files bucket while the platform tfvars leave them commented out', () => {
    const platform = terraform
      .write(
        'platform',
        [
          '# ses_domain = "dev.example.com"',
          '# files_cors_allowed_origins = ["https://app.dev.example.com"]',
        ].join('\n'),
      )
      .platform();

    assert.equal(platform.ses, null);
    assert.equal(platform.files_bucket, null);
    assert.notEqual(platform.api_alb, null);
  });

  it('mocks the real-time ALB with its origin host whenever the environment has compute', () => {
    const platform = terraform.write('platform', '').platform();

    assert.notEqual(platform.realtime_alb, null);
    assert.ok(platform.realtime_alb!.origin_host.startsWith('realtime-'));
  });

  it('mocks SES and the files bucket once the platform tfvars set them', () => {
    const mocks = terraform.write(
      'platform',
      [
        'ses_domain = "dev.example.com"',
        'files_cors_allowed_origins = ["https://app.dev.example.com"]',
      ].join('\n'),
    );

    assert.notEqual(mocks.platform().ses, null);
    assert.notEqual(mocks.platform().files_bucket, null);
    assert.ok('ses-events' in mocks.messaging().queue_arns);
  });

  it('mocks SES when the constructor names it present, whatever the platform tfvars say', () => {
    terraform.write('platform', '# ses_domain = "dev.example.com"\n');
    const mocks = new EnvironmentMocks(terraform.root, 'dev', undefined, [
      PlatformPiece.ses,
    ]);

    assert.notEqual(mocks.platform().ses, null);
    assert.equal(mocks.platform().files_bucket, null);
    assert.ok('ses-events' in mocks.messaging().queue_arns);
  });

  it('mocks one VPC Lattice service per service of the platform tfvars', () => {
    const platform = terraform
      .write('platform', 'services = ["billing", "order-history"]\n')
      .platform();

    assert.deepEqual(Object.keys(platform.internal_service_urls), [
      'billing',
      'order-history',
    ]);
    assert.deepEqual(
      Object.keys(platform.internal_services),
      Object.keys(platform.internal_service_urls),
    );
    assert.ok(
      Object.values(platform.internal_service_urls).every((url) =>
        url.startsWith('https://'),
      ),
    );
    assert.notEqual(platform.lattice, null);
  });

  it('mocks no Lattice when the platform tfvars turn compute off', () => {
    const platform = terraform
      .write('platform', 'compute_enabled = false\nservices = ["billing"]\n')
      .platform();

    assert.equal(platform.lattice, null);
    assert.deepEqual(platform.internal_service_urls, {});
    assert.deepEqual(platform.internal_services, {});
  });

  it('mocks no compute when the platform tfvars turn it off', () => {
    const platform = terraform
      .write('platform', 'compute_enabled = false\n')
      .platform();

    assert.equal(platform.ecs_cluster, null);
    assert.equal(platform.api_alb, null);
    assert.equal(platform.realtime_alb, null);
  });

  it('derives every service access from the producers and consumer of topology.json', () => {
    const access = terraform.write('platform', '').messaging().service_access;

    for (const queue of topology.queues) {
      assert.ok(
        access[queue.consumer].consume_queues.includes(queue.name),
        `${queue.consumer} consumes ${queue.name}`,
      );
      for (const producer of queue.producers ?? []) {
        assert.ok(access[producer].send_queues.includes(queue.name));
      }
    }
    for (const topic of topology.topics) {
      for (const producer of topic.producers ?? []) {
        assert.ok(access[producer].publish_topics.includes(topic.name));
      }
    }
    for (const [service, { consume_queues: queues }] of Object.entries(
      access,
    )) {
      assert.deepEqual(
        queues,
        topology.queues
          .filter((queue) => queue.consumer === service)
          .map((queue) => queue.name)
          .sort(),
      );
    }
  });

  it('mocks the databases and Valkey users of the services in the data tfvars only', () => {
    const data = terraform
      .write(
        'data',
        'db_services = {\n  identity = { shards = 2 }\n}\nvalkey_services = ["identity"]\n',
      )
      .data();

    assert.deepEqual(data.service_databases, {
      identity: { shards: ['identity_shard_0'], catalog: 'identity_catalog' },
    });
    assert.deepEqual(data.db_roles, {
      identity: {
        owner: 'identity_owner',
        app: 'identity_app',
        reader: 'identity_reader',
      },
    });
    assert.deepEqual(Object.keys(data.db_connect_arns.identity), [
      'app',
      'owner',
      'reader',
    ]);
    assert.deepEqual(Object.keys(data.valkey.user_names), ['identity']);
  });

  it('mocks one service-base component per component of the base tfvars, with its runtime and queue', () => {
    terraform.write(
      'services/billing/base',
      [
        'service_name = "billing"',
        'api = { runtime = "lambda" }',
        'workers = {',
        '  usage = { queue = "billing-usage" }',
        '  jobs  = {}',
        '}',
        'consumers = {',
        '  mail_events = {',
        '    queue = "billing-identity"',
        '  }',
        '}',
      ].join('\n'),
    );
    const { components } = new EnvironmentMocks(
      terraform.root,
      'dev',
      'billing',
    ).serviceBase();

    assert.deepEqual(Object.keys(components).sort(), [
      'api',
      'consumer-mail_events',
      'migrate',
      'one-off',
      'worker-jobs',
      'worker-usage',
    ]);
    assert.equal(components.api.runtime, 'lambda');
    assert.equal(components.api.execution_role_arn, null);
    assert.equal(components['worker-usage'].queue, 'billing-usage');
    assert.ok('QUEUE_URL' in components['worker-usage'].environment);
    assert.equal(components['worker-jobs'].queue, null);
    assert.equal(
      components['consumer-mail_events'].name,
      'billing-mail-events',
    );
    assert.equal(components['one-off'].runtime, 'fargate');
    assert.equal(components.migrate.runtime, 'fargate');
  });

  it('gives each queue component the URL the messaging outputs give its queue, .fifo suffix included', () => {
    const topologyFile = join(terraform.root, 'topology.json');
    const original = readFileSync(topologyFile, 'utf8');
    const withFifo = JSON.parse(original);
    withFifo.queues.push({
      name: 'billing-orders',
      fifo: true,
      consumer: 'billing',
    });
    writeFileSync(topologyFile, JSON.stringify(withFifo));
    try {
      terraform.write(
        'services/billing/base',
        'service_name = "billing"\nworkers = {\n  orders = { queue = "billing-orders" }\n}\n',
      );
      const mocks = new EnvironmentMocks(terraform.root, 'dev', 'billing');

      assert.equal(
        mocks.serviceBase().components['worker-orders'].environment.QUEUE_URL,
        mocks.messaging().queue_urls['billing-orders'],
      );
      assert.match(
        mocks.messaging().queue_urls['billing-orders'],
        /nt-env-billing-orders\.fifo$/,
      );
    } finally {
      writeFileSync(topologyFile, original);
    }
  });

  it('mocks the components the service stack runs from the service tfvars', () => {
    terraform.write(
      'services/billing',
      [
        'service_name = "billing"',
        'api = { route_prefixes = ["/v1/billing"] }',
        'workers = {',
        '  usage = {}',
        '  jobs  = {}',
        '}',
        'consumers = {',
        '  mail_events = {}',
        '}',
      ].join('\n'),
    );

    assert.deepEqual(
      new EnvironmentMocks(terraform.root, 'dev', 'billing').service(),
      {
        service_name: 'billing',
        components: [
          'api',
          'consumer-mail_events',
          'worker-jobs',
          'worker-usage',
        ],
      },
    );
  });

  it('names a two-word service by its snake_case service_name and its resources by its folder', () => {
    terraform.write(
      'services/order-history/base',
      'api = { runtime = "fargate" }',
    );
    terraform.write('services/order-history', 'api = {}');
    const mocks = new EnvironmentMocks(terraform.root, 'dev', 'order-history');

    assert.equal(mocks.serviceBase().service_name, 'order_history');
    assert.equal(
      mocks.serviceBase().fargate_environment.SERVICE_NAME,
      'order_history',
    );
    assert.equal(mocks.serviceBase().components.api.name, 'order-history-api');
    assert.equal(mocks.service().service_name, 'order_history');
  });

  it('mocks one service-base secret, delivered by valueFrom and by SECRETS_MAP, so the service stack shows it passes secrets on', () => {
    terraform.write('services/billing/base', 'api = { runtime = "lambda" }');
    const base = new EnvironmentMocks(
      terraform.root,
      'dev',
      'billing',
    ).serviceBase();

    assert.deepEqual(Object.keys(base.fargate_secrets), [
      'SERVICE_BASE_SECRET',
    ]);
    assert.deepEqual(
      JSON.parse(base.lambda_environment.SECRETS_MAP),
      base.fargate_secrets,
    );
    assert.deepEqual(
      base.lambda_secret_arns,
      Object.values(base.fargate_secrets),
    );
  });

  it('records the service stack as applied in the service-base outputs', () => {
    terraform.write('services/billing/base', 'api = { runtime = "lambda" }');

    assert.equal(
      new EnvironmentMocks(terraform.root, 'dev', 'billing').serviceBase()
        .service_applied,
      true,
    );
  });

  it('renders one override_data block per remote state', () => {
    const hcl = terraform.write('platform', '').overrides(['network', 'data']);

    assert.match(hcl, /target = data\.terraform_remote_state\.network/);
    assert.match(hcl, /target = data\.terraform_remote_state\.data/);
    assert.equal(hcl.match(/override_data \{/g)!.length, 2);
  });

  it('lists the service-base and service states of the service for the stack that reads them only once they exist', () => {
    const hcl = new EnvironmentMocks(
      terraform.root,
      'dev',
      'billing',
    ).overrides(['service_states']);

    assert.match(hcl, /target = data\.aws_s3_objects\.service_states/);
    assert.match(
      hcl,
      /keys = \["us-east-1\/services\/billing\/base\/terraform\.tfstate","us-east-1\/services\/billing\/terraform\.tfstate"\]/,
    );
  });

  it('reads the platform, data, service-base and service tfvars only through the TfvarsValues it receives', () => {
    terraform.write('services/billing/base', 'service_name = "billing"');
    terraform.write('services/billing', 'service_name = "billing"');
    const tfvars = new RecordingTfvarsValues();
    const mocks = new EnvironmentMocks(
      terraform.root,
      'dev',
      'billing',
      [],
      tfvars,
    );

    mocks.platform();
    mocks.data();
    mocks.serviceBase();
    mocks.service();

    const stacks = join(terraform.root, 'environments', 'dev');
    assert.deepEqual(tfvars.reads.map(({ file }) => file).sort(), [
      join(stacks, 'data', 'terraform.tfvars'),
      join(stacks, 'platform', 'terraform.tfvars'),
      join(stacks, 'services', 'billing', 'base', 'terraform.tfvars'),
      join(stacks, 'services', 'billing', 'terraform.tfvars'),
    ]);
    assert.ok(tfvars.reads.every(({ names }) => names.length > 0));
  });
});
