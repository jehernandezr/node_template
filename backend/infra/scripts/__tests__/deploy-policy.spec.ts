import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import {
  AwsActionNames,
  DeployActions,
  DeployRequests,
  IamPolicyEvaluator,
  IamReference,
  IamRequest,
  PolicyTemplate,
  TerraformLogCalls,
  type PolicyDocument,
  type RequestOverride,
} from '../aws-actions.ts';
import { HclBlocks } from './utils/hcl-blocks.ts';
import { ScriptRunner } from './utils/script-runner.ts';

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
  attachable_policy_arns: [
    'arn:aws:iam::111111111111:policy/node-template-dev-*',
    'arn:aws:iam::aws:policy/AmazonECSInfrastructureRolePolicyForVpcLattice',
    'arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole',
    'arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy',
  ],
};

/** The deploy policies and the boundary of the oidc-github module, rendered with sample values. */
class RenderedPolicies {
  boundary: PolicyDocument;
  stacks: PolicyDocument;
  pipeline: PolicyDocument;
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
   * @param identity The identity policies.
   * @param action The action.
   * @returns True when allowed.
   */
  allows(identity: IamPolicyEvaluator, action: string): boolean {
    return (
      identity.allows(action) &&
      new IamPolicyEvaluator([this.boundary]).allows(action)
    );
  }

  /**
   * Whether a principal may make a request: its identity policies permit it and the boundary does too.
   * @param identity The identity policies.
   * @param request The request.
   * @returns True when permitted.
   */
  permits(identity: IamPolicyEvaluator, request: IamRequest): boolean {
    return (
      identity.permits(request) &&
      new IamPolicyEvaluator([this.boundary]).permits(request)
    );
  }

  /** @returns The identity policies of the deploy role. */
  identity(): IamPolicyEvaluator {
    return new IamPolicyEvaluator([this.pipeline, this.stacks]);
  }
}

const ADMINISTRATOR = new IamPolicyEvaluator([
  { Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] },
]);
const ADMINISTRATOR_ACCESS = 'arn:aws:iam::aws:policy/AdministratorAccess';
const ACCOUNT_ROLE =
  'arn:aws:iam::111111111111:role/OrganizationAccountAccessRole';
const PREFIX_ROLE = 'arn:aws:iam::111111111111:role/node-template-dev-escalate';
const ROTATION_ROLE =
  'arn:aws:iam::111111111111:role/serverlessrepo-node-template-dev-db-rotation-Role-1';

/** Every `.tf` file under a folder. */
const terraformFiles = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.tf'))
    .map((entry) => join(entry.parentPath, entry.name));

const RECORDED = process.env.DEPLOY_ACTIONS_RECORDED;
const actions = DeployActions.read(ROOT, RECORDED);
/** The checks that need the calls of a whole deploy run only where the emulator-deploy CI job records them. */
const NEEDS_RECORDING = {
  skip:
    RECORDED === undefined &&
    'needs DEPLOY_ACTIONS_RECORDED, the recorded.json of emulator:deploy --destroy --record',
};
const policies = new RenderedPolicies();
const reference = IamReference.read(ROOT);
const requests = new DeployRequests(
  reference,
  actions.document.requests!,
  VALUES,
);

describe('TerraformLogCalls', () => {
  const run = (...args: string[]) =>
    `2026-12-09T22:47:52.399-0500 [INFO]  CLI args: []string{${['/usr/bin/terraform', ...args].map((arg) => JSON.stringify(arg)).join(', ')}}`;
  const call = (method: string) =>
    `2026-12-09T22:47:53.000-0500 [DEBUG] provider.terraform-provider-aws: HTTP Request Sent: rpc.method="${method}" tf_req_id=1`;

  it('files each call under the stack of its run and the phase, plans with apply and destroy plans with destroy', () => {
    assert.deepEqual(
      TerraformLogCalls.parse([
        run('-chdir=/repo/backend/infra/terraform/stacks/data', 'init'),
        run(
          '-chdir=/repo/backend/infra/terraform/stacks/data',
          'plan',
          '-out=x',
        ),
        call('RDS/DescribeDBClusters'),
        '  | {"DBClusterIdentifier":"x"}',
        run('-chdir=/repo/backend/infra/terraform/stacks/data', 'apply', 'x'),
        call('RDS/CreateDBCluster'),
        'rpc.method=S3/PutObject http.method=PUT',
        call('RDS/DescribeDBClusters'),
        run(
          '-chdir=/repo/backend/infra/terraform/stacks/global',
          'plan',
          '-destroy',
        ),
        call('S3/ListBucket'),
        run(
          '-chdir=/repo/backend/infra/terraform/stacks/data',
          'destroy',
          '-auto-approve',
        ),
        call('RDS/DeleteDBCluster'),
      ]),
      {
        data: {
          apply: [
            'RDS/CreateDBCluster',
            'RDS/DescribeDBClusters',
            'S3/PutObject',
          ],
          destroy: ['RDS/DeleteDBCluster'],
        },
        global: { destroy: ['S3/ListBucket'] },
      },
    );
  });

  it('leaves out the calls before the first run and of a run outside a stack folder', () => {
    assert.deepEqual(
      TerraformLogCalls.parse([
        call('STS/GetCallerIdentity'),
        run('-chdir=/repo/elsewhere', 'apply'),
        call('S3/PutObject'),
        run('version'),
        call('S3/GetObject'),
      ]),
      {},
    );
  });

  it('reads a log file line by line across its chunks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'terraform-log-'));
    try {
      const file = join(dir, 'terraform.log');
      const lines = [
        run('-chdir=/repo/stacks/edge', 'apply'),
        'x'.repeat(TerraformLogCalls.CHUNK + 10),
        call('CloudFront/CreateDistribution'),
      ];
      writeFileSync(file, lines.join('\n'));

      assert.deepEqual([...TerraformLogCalls.lines(file)], lines);
      assert.deepEqual(TerraformLogCalls.parse(TerraformLogCalls.lines(file)), {
        edge: { apply: ['CloudFront/CreateDistribution'] },
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
    assert.deepEqual(AwsActionNames.of('CloudFormation/DescribeStacks'), [
      'cloudformation:DescribeStacks',
    ]);
    assert.deepEqual(
      AwsActionNames.of('ServerlessApplicationRepository/GetApplication'),
      ['serverlessrepo:GetApplication'],
    );
    assert.deepEqual(AwsActionNames.of('Lambda/Invoke'), [
      'lambda:InvokeFunction',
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

describe('IamPolicyEvaluator.permits', () => {
  const evaluator = new IamPolicyEvaluator([
    {
      Statement: [
        {
          Effect: 'Allow',
          Action: 'kms:*',
          Resource: '*',
          Condition: { StringEquals: { 'aws:ResourceTag/NamePrefix': 'nt' } },
        },
        {
          Effect: 'Allow',
          Action: 's3:*',
          Resource: 'arn:aws:s3:::nt-*',
        },
        {
          Effect: 'Deny',
          Action: 's3:DeleteBucket',
          NotResource: 'arn:aws:s3:::nt-keep',
          Condition: {
            'ForAllValues:StringNotEquals': {
              'aws:CalledVia': 'cloudformation.amazonaws.com',
            },
          },
        },
        {
          Effect: 'Deny',
          Action: 's3:PutObject',
          Resource: '*',
          Condition: { Bool: { 'aws:ViaAWSService': 'false' } },
        },
      ],
    },
  ]);

  it('needs the tag a statement asks for on the resource', () => {
    assert.equal(
      evaluator.permits(
        new IamRequest('kms:CreateAlias', 'arn:aws:kms:r:1:key/k', {
          'aws:ResourceTag/NamePrefix': 'nt',
        }),
      ),
      true,
    );
    assert.equal(
      evaluator.permits(
        new IamRequest('kms:CreateAlias', 'arn:aws:kms:r:1:alias/nt-a'),
      ),
      false,
    );
  });

  it('matches resources with their case and honors NotResource and the set qualifiers', () => {
    assert.equal(
      evaluator.permits(new IamRequest('s3:ListBucket', 'arn:aws:s3:::nt-a')),
      true,
    );
    assert.equal(
      evaluator.permits(new IamRequest('s3:ListBucket', 'arn:aws:s3:::NT-a')),
      false,
    );
    assert.equal(
      evaluator.permits(new IamRequest('s3:DeleteBucket', 'arn:aws:s3:::nt-a')),
      false,
    );
    assert.equal(
      evaluator.permits(
        new IamRequest('s3:DeleteBucket', 'arn:aws:s3:::nt-a', {
          'aws:CalledVia': ['cloudformation.amazonaws.com'],
        }),
      ),
      true,
    );
    assert.equal(
      evaluator.permits(
        new IamRequest('s3:DeleteBucket', 'arn:aws:s3:::nt-keep'),
      ),
      true,
    );
  });

  it('holds a negated operator on a missing key and a Bool on the value of the request', () => {
    assert.equal(
      evaluator.permits(new IamRequest('s3:PutObject', 'arn:aws:s3:::nt-a/o')),
      true,
    );
    assert.equal(
      evaluator.permits(
        new IamRequest('s3:PutObject', 'arn:aws:s3:::nt-a/o', {
          'aws:ViaAWSService': 'false',
        }),
      ),
      false,
    );
  });

  it('fails on an operator it does not model', () => {
    const unknown = new IamPolicyEvaluator([
      {
        Statement: [
          {
            Effect: 'Allow',
            Action: '*',
            Resource: '*',
            Condition: { NumericLessThan: { 'aws:MultiFactorAuthAge': '1' } },
          },
        ],
      },
    ]);
    assert.throws(
      () => unknown.permits(new IamRequest('s3:GetObject', '*')),
      /NumericLessThan is not modeled/,
    );
  });
});

describe('IamReference', () => {
  const services = {
    kms: {
      Actions: [
        {
          Name: 'CreateAlias',
          Resources: [{ Name: 'alias' }, { Name: 'key' }],
        },
        {
          Name: 'CreateKey',
          ActionConditionKeys: ['aws:RequestTag/${TagKey}'],
        },
      ],
      Resources: [
        {
          Name: 'alias',
          ARNFormats: [
            'arn:${Partition}:kms:${Region}:${Account}:alias/${Alias}',
          ],
        },
        {
          Name: 'key',
          ARNFormats: [
            'arn:${Partition}:kms:${Region}:${Account}:key/${KeyId}',
          ],
          ConditionKeys: ['aws:ResourceTag/${TagKey}'],
        },
      ],
    },
  };

  it('keeps the resource types, their tags and the request tags of each action', () => {
    assert.deepEqual(
      IamReference.extract(services, ['kms:CreateKey', 'kms:createalias'])
        .document,
      {
        actions: {
          'kms:CreateKey': { requestTags: true, resources: [] },
          'kms:createalias': {
            requestTags: false,
            resources: [
              {
                type: 'alias',
                arn: 'arn:${Partition}:kms:${Region}:${Account}:alias/${Alias}',
                taggable: false,
              },
              {
                type: 'key',
                arn: 'arn:${Partition}:kms:${Region}:${Account}:key/${KeyId}',
                taggable: true,
              },
            ],
          },
        },
      },
    );
  });

  it('names every action the reference does not list', () => {
    assert.throws(
      () => IamReference.extract(services, ['kms:Nope', 'sqs:SendMessage']),
      /no action kms:Nope, sqs:SendMessage/,
    );
  });
});

describe('deploy policy', () => {
  it('renders every template with the policy_values of the module and nothing else', () => {
    const main = readFileSync(
      join(TERRAFORM, 'modules/oidc-github/main.tf'),
      'utf8',
    );
    const block = /policy_values = \{\n([\s\S]*?)\n {2}\}/.exec(main)![1];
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

  it(
    'has the calls of the apply and the destroy of every stack, each mapped to an IAM action',
    NEEDS_RECORDING,
    () => {
      assert.deepEqual(
        Object.keys(actions.recorded).sort(),
        [...STACKS].sort(),
      );
      for (const stack of STACKS) {
        for (const phase of ['apply', 'destroy']) {
          assert.ok(
            actions.recorded[stack]?.[phase]?.length > 0,
            `${stack} ${phase}`,
          );
        }
      }
      assert.ok(actions.recordedActions().size > 50);
    },
  );

  it('lets the deploy role call every recorded and reviewed action within its boundary', () => {
    const identity = policies.identity();
    const missing = [...actions.all()]
      .filter(([action]) => !policies.allows(identity, action))
      .map(([action, source]) => `${action} (${source})`);

    assert.deepEqual(missing, []);
  });

  it(
    'carries no action pattern that no recorded or reviewed action needs',
    NEEDS_RECORDING,
    () => {
      const needed = [...actions.all().keys()];
      const unneeded = new IamPolicyEvaluator([policies.stacks])
        .allowedPatterns()
        .filter(
          (pattern) =>
            !needed.some((action) =>
              IamPolicyEvaluator.matches(pattern, action),
            ),
        );

      assert.deepEqual(unneeded, []);
    },
  );

  it(
    'fails for an action once every pattern that allows it is taken out of the deploy policy',
    NEEDS_RECORDING,
    () => {
      const identity = policies.identity();
      for (const action of actions.recordedActions().keys()) {
        const narrower = identity
          .allowedPatterns()
          .filter((pattern) => IamPolicyEvaluator.matches(pattern, action))
          .reduce((evaluator, pattern) => evaluator.without(pattern), identity);
        assert.equal(policies.allows(narrower, action), false, action);
      }
    },
  );

  it('stays within the 6144 characters of a managed policy for the longest name_prefix', () => {
    for (const template of [
      'deploy-stacks.json.tftpl',
      'boundary.json.tftpl',
    ]) {
      const longest = new PolicyTemplate(ROOT, template).render({
        ...VALUES,
        name_prefix: 'a'.repeat(22),
      });

      assert.ok(JSON.stringify(longest).length < 6144, template);
    }
  });

  it('gives every role a stack creates the boundary of the pipeline roles as an argument of the role', () => {
    const roles = terraformFiles(TERRAFORM)
      .filter((file) => !file.includes('/modules/oidc-github/'))
      .flatMap((file) =>
        HclBlocks.of(file)
          .blocks('resource "aws_iam_role"')
          .map((role) => ({ ...role, file: relative(TERRAFORM, file) })),
      );

    assert.ok(roles.length >= 10);
    assert.deepEqual(
      roles
        .filter((role) => !role.arguments.includes('permissions_boundary'))
        .map(({ file, name }) => `${file} ${name}`),
      [],
    );
  });

  it('finds a boundary written inside a trust document as missing from the role', () => {
    const blocks = new HclBlocks(
      [
        'resource "aws_iam_role" "nested" {',
        '  name = "nested"',
        '',
        '  assume_role_policy = jsonencode({',
        '    permissions_boundary = var.permissions_boundary',
        '    Version              = "2012-10-17"',
        '  })',
        '}',
        'resource "aws_iam_role" "direct" {',
        '  name                 = "direct"',
        '  permissions_boundary = var.permissions_boundary',
        '}',
        '',
      ].join('\n'),
    ).blocks('resource "aws_iam_role"');

    assert.deepEqual(
      blocks.map(({ name, arguments: names }) => [
        name,
        names.includes('permissions_boundary'),
      ]),
      [
        ['nested', false],
        ['direct', true],
      ],
    );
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

  it('has the resource types of every action and a reason for every request', () => {
    for (const action of actions.all().keys()) {
      const entry = reference.entry(action);
      const override: Partial<RequestOverride> =
        actions.document.requests![action] ?? {};
      const types = entry.resources.map(({ type }) => type);
      for (const type of [
        ...Object.keys(override.arns ?? {}),
        ...(override.skip ?? []),
      ]) {
        assert.ok(types.includes(type), `${action} has no resource ${type}`);
      }
    }
    for (const [action, override] of Object.entries(
      actions.document.requests!,
    )) {
      assert.ok(override.reason.length > 0, action);
    }
  });

  it('shapes a request only for a deploy action', NEEDS_RECORDING, () => {
    for (const action of Object.keys(actions.document.requests!)) {
      assert.ok(actions.all().has(action), `${action} is not a deploy action`);
    }
  });

  it('reads only the X-Origin-Verify secret value', () => {
    const identity = policies.identity();
    const secret = (name: string): IamRequest =>
      new IamRequest(
        'secretsmanager:GetSecretValue',
        `arn:aws:secretsmanager:us-east-1:111111111111:secret:${name}-AbCdEf`,
      );

    assert.deepEqual(
      [
        'node-template-dev-api/origin-verify',
        'node-template-dev/identity/IDENTITY_TOKEN_PEPPER',
        'node-template-dev-postgres/identity_app',
      ].map((name) => [name, policies.permits(identity, secret(name))]),
      [
        ['node-template-dev-api/origin-verify', true],
        ['node-template-dev/identity/IDENTITY_TOKEN_PEPPER', false],
        ['node-template-dev-postgres/identity_app', false],
      ],
    );
  });

  it('lets the deploy role make every request of its stacks, on their resources and with their tags', () => {
    const identity = policies.identity();
    const denied = [...actions.all()].flatMap(([action, source]) =>
      requests
        .of(action)
        .filter((request) => !policies.permits(identity, request))
        .map((request) => `${action} on ${request.resource} (${source})`),
    );

    assert.deepEqual(denied, []);
  });

  it('attaches only an environment policy or an AWS managed policy named by its literal ARN', () => {
    const literal = /^"arn:\$\{[^}]+\}:iam::aws:policy\/[\w/-]+"$/;
    const environment = /^aws_iam_policy\.\w+(\[[^\]]+\])?\.arn$/;
    const unchecked = terraformFiles(TERRAFORM)
      .filter(
        (file) =>
          !file.includes('/modules/oidc-github/') && !file.includes('/tests/'),
      )
      .flatMap((file) =>
        [
          ...readFileSync(file, 'utf8').matchAll(
            /^\s*(policy_arn|managed_policy_arns)\s*=\s*(.+?)\s*$/gm,
          ),
        ]
          .filter(
            ([, attribute, value]) =>
              attribute === 'managed_policy_arns' ||
              !(literal.test(value) || environment.test(value)),
          )
          .map(([line]) => `${relative(TERRAFORM, file)}: ${line.trim()}`),
      );

    assert.deepEqual(unchecked, []);
  });

  it('lets the stacks attach every AWS managed policy they name and no other', () => {
    const named = [
      ...new Set(
        terraformFiles(TERRAFORM)
          .filter(
            (file) =>
              !file.includes('/modules/oidc-github/') &&
              !file.includes('/tests/'),
          )
          .flatMap((file) =>
            [
              ...readFileSync(file, 'utf8').matchAll(
                /"arn:\$\{[^}]+\}:iam::aws:policy\/([\w/-]+)"/g,
              ),
            ].map((match) => `arn:aws:iam::aws:policy/${match[1]}`),
          ),
      ),
    ];
    const attach = (policy: string): IamRequest =>
      new IamRequest('iam:AttachRolePolicy', PREFIX_ROLE, {
        'iam:PermissionsBoundary': VALUES.boundary_arn,
        'iam:PolicyARN': policy,
      });

    assert.ok(named.length >= 3);
    for (const policy of named) {
      assert.equal(
        policies.permits(policies.identity(), attach(policy)),
        true,
        policy,
      );
    }
    assert.equal(
      policies.permits(policies.identity(), attach(ADMINISTRATOR_ACCESS)),
      false,
    );
    assert.equal(
      policies.permits(ADMINISTRATOR, attach(ADMINISTRATOR_ACCESS)),
      false,
    );
  });

  it('keeps a role with AdministratorAccess inside the boundary from IAM users, groups, keys and foreign roles', () => {
    const user = 'arn:aws:iam::111111111111:user/escalate';
    const group = 'arn:aws:iam::111111111111:group/escalate';
    const escalations = [
      ['iam:CreateUser', user],
      ['iam:UpdateUser', user],
      ['iam:AttachUserPolicy', user],
      ['iam:PutUserPolicy', user],
      ['iam:CreateAccessKey', user],
      ['iam:UpdateAccessKey', user],
      ['iam:CreateLoginProfile', user],
      ['iam:UpdateLoginProfile', user],
      ['iam:CreateGroup', group],
      ['iam:AttachGroupPolicy', group],
      ['iam:PutGroupPolicy', group],
      ['iam:AddUserToGroup', group],
      ['iam:CreatePolicyVersion', 'arn:aws:iam::111111111111:policy/foreign'],
      [
        'iam:SetDefaultPolicyVersion',
        'arn:aws:iam::111111111111:policy/foreign',
      ],
      ['iam:UpdateAssumeRolePolicy', ACCOUNT_ROLE],
      ['sts:AssumeRole', ACCOUNT_ROLE],
    ];

    assert.deepEqual(
      escalations.filter(([action, resource]) =>
        policies.permits(ADMINISTRATOR, new IamRequest(action, resource)),
      ),
      [],
    );
    for (const [action] of escalations.slice(0, 12)) {
      assert.equal(policies.allows(ADMINISTRATOR, action), false, action);
    }
    assert.equal(
      policies.permits(
        ADMINISTRATOR,
        new IamRequest(
          'iam:CreatePolicyVersion',
          'arn:aws:iam::111111111111:policy/node-template-dev-service',
        ),
      ),
      true,
    );
  });

  it('lets CloudFormation run only change sets the Serverless Application Repository creates from its templates', () => {
    const stack =
      'arn:aws:cloudformation:us-east-1:111111111111:stack/serverlessrepo-node-template-dev-db-rotation/1';
    const repository = {
      'aws:ViaAWSService': 'true',
      'aws:CalledVia': ['serverlessrepo.amazonaws.com'],
      'cloudformation:TemplateUrl':
        'https://awsserverlessrepo-changesets-1a2b.s3.amazonaws.com/t.yaml',
    };
    const changeSet = (context: Record<string, string | string[]>): boolean =>
      policies.permits(
        policies.identity(),
        new IamRequest('cloudformation:CreateChangeSet', stack, context),
      );

    assert.equal(changeSet(repository), true);
    assert.equal(
      changeSet({
        ...repository,
        'aws:ViaAWSService': 'false',
        'aws:CalledVia': [],
      }),
      false,
    );
    assert.equal(
      changeSet({
        ...repository,
        'cloudformation:TemplateUrl':
          'https://attacker.s3.amazonaws.com/t.yaml',
      }),
      false,
    );
    for (const action of [
      'cloudformation:CreateStack',
      'cloudformation:UpdateStack',
    ]) {
      assert.equal(policies.allows(ADMINISTRATOR, action), false, action);
    }
  });

  it('lets CloudFormation create the rotation role without the boundary and nothing else do it', () => {
    const create = (context: Record<string, string | string[]>): boolean =>
      policies.permits(
        policies.identity(),
        new IamRequest('iam:CreateRole', ROTATION_ROLE, context),
      );

    assert.equal(
      create({ 'aws:CalledVia': ['cloudformation.amazonaws.com'] }),
      true,
    );
    assert.equal(create({}), false);
  });

  it('keeps the CloudFormation exemption to the rotation role, even for a role with AdministratorAccess', () => {
    const viaCloudFormation = {
      'aws:CalledVia': ['cloudformation.amazonaws.com'],
    };
    const escalations = [
      new IamRequest('iam:CreateRole', PREFIX_ROLE, viaCloudFormation),
      new IamRequest(
        'iam:CreateRole',
        'arn:aws:iam::111111111111:role/serverlessrepo-node-template-prod-x',
        viaCloudFormation,
      ),
      new IamRequest('iam:PutRolePolicy', PREFIX_ROLE, viaCloudFormation),
      new IamRequest('iam:AttachRolePolicy', PREFIX_ROLE, {
        ...viaCloudFormation,
        'iam:PermissionsBoundary': VALUES.boundary_arn,
        'iam:PolicyARN': ADMINISTRATOR_ACCESS,
      }),
      new IamRequest('iam:PassRole', ACCOUNT_ROLE, viaCloudFormation),
      new IamRequest('iam:PassRole', ROTATION_ROLE),
      new IamRequest('cloudformation:CreateResource', '*'),
      new IamRequest('cloudformation:UpdateResource', '*', viaCloudFormation),
    ];

    assert.deepEqual(
      escalations
        .filter((request) => policies.permits(ADMINISTRATOR, request))
        .map(({ action, resource }) => `${action} on ${resource}`),
      [],
    );
    assert.equal(
      policies.permits(
        ADMINISTRATOR,
        new IamRequest('iam:PassRole', ROTATION_ROLE, viaCloudFormation),
      ),
      true,
    );
  });
});
