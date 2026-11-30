import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import {
  AwsActionNames,
  DeployActions,
  IamPolicyEvaluator,
  PolicyTemplate,
  ProviderLogCalls,
} from '../aws-actions.mjs';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = join(ScriptRunner.scriptsDir, '..', '..', '..');
const TERRAFORM = join(ROOT, 'backend/infra/terraform');
const STACKS = [
  'global',
  'network',
  'platform',
  'data',
  'messaging',
  'edge',
  'service-base',
  'service',
];
const VALUES = {
  partition: 'aws',
  region: 'us-east-1',
  account_id: '111111111111',
  name_prefix: 'node-template-dev',
  boundary_arn:
    'arn:aws:iam::111111111111:policy/node-template-dev-github-boundary',
  state_bucket_arn: 'arn:aws:s3:::node-template-dev-tfstate',
  ecr_repository_arns: [
    'arn:aws:ecr:us-east-1:111111111111:repository/node-template-dev/tasks',
  ],
  artifacts_bucket_arn: 'arn:aws:s3:::node-template-dev-artifacts',
  artifacts_kms_key_arn: 'arn:aws:kms:us-east-1:111111111111:key/artifacts',
  promotion_source_prefix: 'node-template-dev',
  rotation_application_account: '297356786788',
};

/** The deploy policies and the boundary of the oidc-github module, rendered with sample values. */
class RenderedPolicies {
  constructor() {
    this.pipeline = new PolicyTemplate(
      ROOT,
      'deploy-pipeline.json.tftpl',
    ).render(VALUES);
    this.stacks = new PolicyTemplate(ROOT, 'deploy-stacks.json.tftpl').render(
      VALUES,
    );
    this.boundary = new PolicyTemplate(ROOT, 'boundary.json.tftpl').render(
      VALUES,
    );
  }

  /**
   * Whether the deploy role may call an action: its policies allow it and the boundary does not deny it.
   * @param {IamPolicyEvaluator} identity The identity policies.
   * @param {string} action The action.
   * @returns {boolean} True when allowed.
   */
  allows(identity, action) {
    return (
      identity.allows(action) &&
      new IamPolicyEvaluator([this.boundary]).allows(action)
    );
  }

  /** @returns {IamPolicyEvaluator} The identity policies of the deploy role. */
  identity() {
    return new IamPolicyEvaluator([this.pipeline, this.stacks]);
  }
}

/** Every `.tf` file under a folder. */
const terraformFiles = (folder) =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.tf'))
    .map((entry) => join(entry.parentPath, entry.name));

const actions = DeployActions.read(ROOT);
const policies = new RenderedPolicies();

describe('ProviderLogCalls', () => {
  it('reads each rpc.method of a provider log once, quoted or not', () => {
    assert.deepEqual(
      ProviderLogCalls.parse(
        [
          '2026-11-30T18:43:24.982Z [DEBUG] provider: HTTP Request Sent: rpc.method="CloudWatch Logs/CreateLogGroup" tf_req_id=1',
          '  | {"logGroupName":"x"}',
          '2026-11-30T18:43:25.000Z [DEBUG] provider: HTTP Response Received: rpc.method=S3/PutObject http.method=PUT',
          '2026-11-30T18:43:26.000Z [DEBUG] provider: retry: rpc.method="CloudWatch Logs/CreateLogGroup"',
        ].join('\n'),
      ),
      ['CloudWatch Logs/CreateLogGroup', 'S3/PutObject'],
    );
  });
});

describe('AwsActionNames', () => {
  it('names the IAM action of a call, with the renames IAM uses', () => {
    assert.deepEqual(AwsActionNames.of('CloudWatch Logs/CreateLogGroup'), [
      'logs:CreateLogGroup',
    ]);
    assert.deepEqual(AwsActionNames.of('S3/HeadBucket'), ['s3:ListBucket']);
    assert.deepEqual(AwsActionNames.of('S3/CopyObject'), [
      's3:GetObject',
      's3:PutObject',
    ]);
    assert.deepEqual(AwsActionNames.of('Budgets/DescribeBudget'), [
      'budgets:ViewBudget',
    ]);
    assert.deepEqual(AwsActionNames.of('ApiGatewayV2/CreateRoute'), [
      'apigateway:POST',
    ]);
    assert.deepEqual(AwsActionNames.of('STS/GetCallerIdentity'), []);
  });

  it('fails on a service it has no IAM prefix for', () => {
    assert.throws(
      () => AwsActionNames.of('Unknown Service/DoThing'),
      /no IAM prefix for the AWS service Unknown Service/,
    );
  });
});

describe('IamPolicyEvaluator', () => {
  it('matches wildcards without case and lets an unconditional deny on every resource win', () => {
    const evaluator = new IamPolicyEvaluator([
      {
        Statement: [
          {
            Effect: 'Allow',
            Action: ['ec2:Describe*', 'iam:*'],
            Resource: '*',
          },
          { Effect: 'Deny', Action: 'iam:CreateUser', Resource: '*' },
          {
            Effect: 'Deny',
            Action: 'iam:CreateRole',
            Resource: '*',
            Condition: { StringNotEquals: { 'iam:PermissionsBoundary': 'x' } },
          },
        ],
      },
    ]);

    assert.equal(evaluator.allows('ec2:describevpcs'), true);
    assert.equal(evaluator.allows('ec2:CreateVpc'), false);
    assert.equal(evaluator.allows('iam:CreateUser'), false);
    assert.equal(evaluator.allows('iam:CreateRole'), true);
    assert.equal(evaluator.without('iam:*').allows('iam:CreateRole'), false);
  });
});

describe('deploy policy', () => {
  it('renders every template with the policy_values of the module and nothing else', () => {
    const main = readFileSync(
      join(TERRAFORM, 'modules/oidc-github/main.tf'),
      'utf8',
    );
    const block = /policy_values = \{\n([\s\S]*?)\n {2}\}/.exec(main)[1];
    const declared = [...block.matchAll(/^\s+(\w+)\s+=/gm)]
      .map((match) => match[1])
      .sort();
    const used = new Set(
      readdirSync(join(ROOT, PolicyTemplate.FOLDER)).flatMap((name) =>
        new PolicyTemplate(ROOT, name).variables(),
      ),
    );

    assert.deepEqual([...used].sort(), declared);
    assert.deepEqual(Object.keys(VALUES).sort(), declared);
  });

  it('has the calls of the apply and the destroy of every stack, each mapped to an IAM action', () => {
    assert.deepEqual(
      Object.keys(actions.document.recorded).sort(),
      [...STACKS].sort(),
    );
    for (const stack of STACKS) {
      for (const phase of ['apply', 'destroy']) {
        assert.ok(
          actions.document.recorded[stack][phase].length > 0,
          `${stack} ${phase}`,
        );
      }
    }
    assert.ok(actions.recordedActions().size > 50);
  });

  it('has a reviewed entry with a reason for every resource type the emulator skips', () => {
    const coverage = JSON.parse(
      readFileSync(join(ROOT, 'backend/infra/emulator/coverage.json'), 'utf8'),
    ).resources;
    const skipped = Object.keys(coverage).filter(
      (type) => coverage[type].coverage === 'skipped',
    );
    for (const type of skipped) {
      const entry = actions.document.reviewed[type];
      assert.ok(entry, `no reviewed actions for ${type}`);
      assert.ok(entry.actions.length > 0 && entry.reason.length > 0, type);
    }
  });

  it('lets the deploy role call every recorded and reviewed action within its boundary', () => {
    const identity = policies.identity();
    const missing = [...actions.all()]
      .filter(([action]) => !policies.allows(identity, action))
      .map(([action, source]) => `${action} (${source})`);

    assert.deepEqual(missing, []);
  });

  it('carries no action pattern that no recorded or reviewed action needs', () => {
    const needed = [...actions.all().keys()];
    const unneeded = new IamPolicyEvaluator([policies.stacks])
      .allowedPatterns()
      .filter(
        (pattern) =>
          !needed.some((action) => IamPolicyEvaluator.matches(pattern, action)),
      );

    assert.deepEqual(unneeded, []);
  });

  it('fails for an action once every pattern that allows it is taken out of the deploy policy', () => {
    const identity = policies.identity();
    for (const action of actions.recordedActions().keys()) {
      const narrower = identity
        .allowedPatterns()
        .filter((pattern) => IamPolicyEvaluator.matches(pattern, action))
        .reduce((evaluator, pattern) => evaluator.without(pattern), identity);
      assert.equal(policies.allows(narrower, action), false, action);
    }
  });

  it('stays within the 6144 characters of a managed policy for the longest name_prefix', () => {
    const longest = new PolicyTemplate(ROOT, 'deploy-stacks.json.tftpl').render(
      {
        ...VALUES,
        name_prefix: 'a'.repeat(22),
      },
    );

    assert.ok(JSON.stringify(longest).length < 6144);
  });

  it('gives every role a stack creates the boundary of the pipeline roles', () => {
    const unbound = terraformFiles(TERRAFORM)
      .filter((file) => !file.includes('/modules/oidc-github/'))
      .flatMap((file) => {
        const text = readFileSync(file, 'utf8');
        return [
          ...text.matchAll(
            /^resource "aws_iam_role" "(\w+)" \{\n([\s\S]*?)^\}/gm,
          ),
        ]
          .filter(([, , body]) => !/^\s+permissions_boundary\s+=/m.test(body))
          .map(([, name]) => `${relative(TERRAFORM, file)} ${name}`);
      });

    assert.deepEqual(unbound, []);
  });

  it('hands that boundary to every module of a stack that creates roles', () => {
    const creators = readdirSync(join(TERRAFORM, 'modules')).filter(
      (module) =>
        module !== 'oidc-github' &&
        terraformFiles(join(TERRAFORM, 'modules', module)).some((file) =>
          /^resource "aws_iam_role" /m.test(readFileSync(file, 'utf8')),
        ),
    );
    const calls = terraformFiles(join(TERRAFORM, 'stacks')).flatMap((file) =>
      [
        ...readFileSync(file, 'utf8').matchAll(
          /^module "(\w+)" \{\n([\s\S]*?)^\}/gm,
        ),
      ]
        .filter(([, , body]) =>
          creators.some(
            (module) =>
              body.includes(`source = "../../modules/${module}"`) ||
              new RegExp(
                `source\\s+=\\s+"\\.\\./\\.\\./modules/${module}"`,
              ).test(body),
          ),
        )
        .map(([, name, body]) => ({
          name: `${relative(TERRAFORM, file)} ${name}`,
          body,
        })),
    );

    assert.ok(creators.length >= 5);
    assert.ok(calls.length >= 5);
    assert.deepEqual(
      calls
        .filter(
          ({ body }) =>
            !/^\s+permissions_boundary\s+=\s+local\.pipeline_boundary_arn$/m.test(
              body,
            ),
        )
        .map(({ name }) => name),
      [],
    );
  });
});
