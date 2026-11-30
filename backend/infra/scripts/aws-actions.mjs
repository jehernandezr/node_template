import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The AWS calls in a Terraform provider log: the `rpc.method` field the AWS provider writes for every SDK call at
 * debug level, as `<service id>/<operation>`.
 */
export class ProviderLogCalls {
  static RPC_METHOD = /rpc\.method=(?:"([^"]+)"|(\S+))/g;

  /**
   * The distinct calls of a log.
   * @param {string} text Content of a `TF_LOG_PATH` file written with `TF_LOG_PROVIDER=DEBUG`.
   * @returns {string[]} Each `<service id>/<operation>` once, sorted.
   */
  static parse(text) {
    const calls = new Set();
    for (const match of text.matchAll(ProviderLogCalls.RPC_METHOD)) {
      calls.add(match[1] ?? match[2]);
    }
    return [...calls].sort();
  }
}

/** The IAM action that authorizes each AWS SDK call. */
export class AwsActionNames {
  static PREFIXES = {
    ACM: 'acm',
    'API Gateway': 'apigateway',
    ApiGatewayV2: 'apigateway',
    'Application Auto Scaling': 'application-autoscaling',
    Budgets: 'budgets',
    CloudFront: 'cloudfront',
    CloudWatch: 'cloudwatch',
    'CloudWatch Logs': 'logs',
    EC2: 'ec2',
    EFS: 'elasticfilesystem',
    ECR: 'ecr',
    ECS: 'ecs',
    ElastiCache: 'elasticache',
    'Elastic Load Balancing v2': 'elasticloadbalancing',
    EventBridge: 'events',
    IAM: 'iam',
    KMS: 'kms',
    Lambda: 'lambda',
    RDS: 'rds',
    'Route 53': 'route53',
    S3: 's3',
    'Secrets Manager': 'secretsmanager',
    SESv2: 'ses',
    SES: 'ses',
    SNS: 'sns',
    SQS: 'sqs',
    SSM: 'ssm',
    STS: 'sts',
    'VPC Lattice': 'vpc-lattice',
    WAFV2: 'wafv2',
    ServiceDiscovery: 'servicediscovery',
    Scheduler: 'scheduler',
  };

  static UNAUTHORIZED = ['STS/GetCallerIdentity'];

  static RENAMES = {
    s3: {
      CopyObject: ['GetObject', 'PutObject'],
      DeleteBucketCors: ['PutBucketCORS'],
      DeleteBucketEncryption: ['PutEncryptionConfiguration'],
      DeleteBucketLifecycle: ['PutLifecycleConfiguration'],
      DeleteBucketOwnershipControls: ['PutBucketOwnershipControls'],
      DeleteBucketTagging: ['PutBucketTagging'],
      DeleteObjects: ['DeleteObject'],
      DeletePublicAccessBlock: ['PutBucketPublicAccessBlock'],
      GetBucketAccelerateConfiguration: ['GetAccelerateConfiguration'],
      GetBucketCors: ['GetBucketCORS'],
      GetBucketEncryption: ['GetEncryptionConfiguration'],
      GetBucketLifecycleConfiguration: ['GetLifecycleConfiguration'],
      GetBucketNotificationConfiguration: ['GetBucketNotification'],
      GetBucketReplication: ['GetReplicationConfiguration'],
      GetObjectLockConfiguration: ['GetBucketObjectLockConfiguration'],
      GetPublicAccessBlock: ['GetBucketPublicAccessBlock'],
      HeadBucket: ['ListBucket'],
      HeadObject: ['GetObject'],
      ListObjects: ['ListBucket'],
      ListObjectsV2: ['ListBucket'],
      ListObjectVersions: ['ListBucketVersions'],
      PutBucketCors: ['PutBucketCORS'],
      PutBucketEncryption: ['PutEncryptionConfiguration'],
      PutBucketLifecycleConfiguration: ['PutLifecycleConfiguration'],
      PutBucketNotificationConfiguration: ['PutBucketNotification'],
      PutPublicAccessBlock: ['PutBucketPublicAccessBlock'],
    },
    budgets: {
      CreateBudget: ['ModifyBudget'],
      CreateNotification: ['ModifyBudget'],
      CreateSubscriber: ['ModifyBudget'],
      DeleteBudget: ['ModifyBudget'],
      DeleteNotification: ['ModifyBudget'],
      DeleteSubscriber: ['ModifyBudget'],
      DescribeBudget: ['ViewBudget'],
      DescribeNotificationsForBudget: ['ViewBudget'],
      DescribeSubscribersForNotification: ['ViewBudget'],
      UpdateBudget: ['ModifyBudget'],
      UpdateNotification: ['ModifyBudget'],
      UpdateSubscriber: ['ModifyBudget'],
    },
    cloudfront: {
      CreateDistributionWithTags: ['CreateDistribution', 'TagResource'],
    },
  };

  static HTTP_VERBS = [
    [/^(Get|List)/, 'GET'],
    [/^(Create|Tag)/, 'POST'],
    [/^(Import|Reimport)/, 'PUT'],
    [/^Update/, 'PATCH'],
    [/^(Delete|Untag)/, 'DELETE'],
  ];

  /**
   * The IAM actions one SDK call needs.
   * @param {string} call `<service id>/<operation>`, as the provider logs it.
   * @returns {string[]} `<prefix>:<action>` names; none for a call that needs no permission.
   * @throws Error for a service id with no IAM prefix here, so a new service is mapped before it is trusted.
   */
  static of(call) {
    if (AwsActionNames.UNAUTHORIZED.includes(call)) return [];
    const separator = call.lastIndexOf('/');
    const service = call.slice(0, separator);
    const operation = call.slice(separator + 1);
    const prefix = AwsActionNames.PREFIXES[service];
    if (prefix === undefined) {
      throw new Error(
        `no IAM prefix for the AWS service ${service}: add it to AwsActionNames.PREFIXES`,
      );
    }
    if (prefix === 'apigateway') {
      const verb = AwsActionNames.HTTP_VERBS.find(([pattern]) =>
        pattern.test(operation),
      );
      if (verb === undefined) {
        throw new Error(`no HTTP verb for the API Gateway call ${operation}`);
      }
      return [`apigateway:${verb[1]}`];
    }
    const renamed = AwsActionNames.RENAMES[prefix]?.[operation] ?? [operation];
    return renamed.map((action) => `${prefix}:${action}`);
  }
}

/**
 * The actions of the deploy role: the calls the simulated deploy recorded per stack and phase, and the reviewed list
 * for what the emulator skips and for the pipeline steps outside Terraform, from
 * `backend/infra/emulator/deploy-actions.json`.
 */
export class DeployActions {
  static FILE = 'backend/infra/emulator/deploy-actions.json';

  /**
   * @param {{ recorded: Record<string, Record<string, string[]>>,
   *   reviewed: Record<string, { actions: string[], reason: string }> }} document The file content.
   */
  constructor(document) {
    this.document = document;
  }

  /**
   * Reads the file of the repository.
   * @param {string} root Repository root.
   * @returns {DeployActions} Its actions.
   */
  static read(root) {
    return new DeployActions(
      JSON.parse(readFileSync(join(root, DeployActions.FILE), 'utf8')),
    );
  }

  /**
   * Every IAM action the recorded calls need, with the stack and phase that made each first.
   * @returns {Map<string, string>} Action to `<stack> <phase>`.
   */
  recordedActions() {
    const actions = new Map();
    for (const [stack, phases] of Object.entries(this.document.recorded)) {
      for (const [phase, calls] of Object.entries(phases)) {
        for (const action of calls.flatMap((call) => AwsActionNames.of(call))) {
          if (!actions.has(action)) actions.set(action, `${stack} ${phase}`);
        }
      }
    }
    return actions;
  }

  /**
   * Every IAM action of the reviewed list, with the entry that names it first.
   * @returns {Map<string, string>} Action to entry.
   */
  reviewedActions() {
    const actions = new Map();
    for (const [entry, { actions: names }] of Object.entries(
      this.document.reviewed,
    )) {
      for (const action of names) {
        if (!actions.has(action)) actions.set(action, entry);
      }
    }
    return actions;
  }

  /**
   * The recorded and reviewed actions together.
   * @returns {Map<string, string>} Action to where it comes from.
   */
  all() {
    return new Map([...this.reviewedActions(), ...this.recordedActions()]);
  }
}

/**
 * Evaluates IAM policy documents at the level of actions: whether some statement allows an action and no statement
 * without a condition denies it. Resources and conditions narrow what a statement reaches; they are checked by the
 * Terraform tests, not here.
 */
export class IamPolicyEvaluator {
  /**
   * @param {{ Statement: object[] }[]} documents The policies that together grant the actions.
   */
  constructor(documents) {
    this.statements = documents.flatMap((document) =>
      [document.Statement].flat(),
    );
  }

  /**
   * Whether an action pattern of IAM matches an action, ignoring case as IAM does.
   * @param {string} pattern Such as `ec2:Describe*`.
   * @param {string} action Such as `ec2:DescribeVpcs`.
   * @returns {boolean} True on a match.
   */
  static matches(pattern, action) {
    const expression = pattern
      .split('*')
      .map((part) =>
        part
          .split('?')
          .map((text) => text.replace(/[.+^${}()|[\]\\]/g, '\\$&'))
          .join('.'),
      )
      .join('.*');
    return new RegExp(`^${expression}$`, 'i').test(action);
  }

  /**
   * Whether a statement names an action through `Action` or `NotAction`.
   * @param {object} statement The statement, with its `Action` or `NotAction` patterns.
   * @param {string} action The action.
   * @returns {boolean} True when the statement applies to the action.
   */
  static names(statement, action) {
    if (statement.NotAction !== undefined) {
      return ![statement.NotAction]
        .flat()
        .some((pattern) => IamPolicyEvaluator.matches(pattern, action));
    }
    return [statement.Action]
      .flat()
      .some((pattern) => IamPolicyEvaluator.matches(pattern, action));
  }

  /**
   * Whether the documents allow an action for some resource.
   * @param {string} action The action.
   * @returns {boolean} True when an `Allow` names it and no unconditional `Deny` on every resource does.
   */
  allows(action) {
    const denied = this.statements.some(
      (statement) =>
        statement.Effect === 'Deny' &&
        statement.Condition === undefined &&
        statement.Resource === '*' &&
        IamPolicyEvaluator.names(statement, action),
    );
    return (
      !denied &&
      this.statements.some(
        (statement) =>
          statement.Effect === 'Allow' &&
          IamPolicyEvaluator.names(statement, action),
      )
    );
  }

  /**
   * The action patterns of every `Allow` statement.
   * @returns {string[]} Each pattern once.
   */
  allowedPatterns() {
    return [
      ...new Set(
        this.statements
          .filter((statement) => statement.Effect === 'Allow')
          .flatMap((statement) => [statement.Action ?? []].flat()),
      ),
    ];
  }

  /**
   * The same documents without one action pattern in any `Allow` statement.
   * @param {string} pattern The pattern to take out.
   * @returns {IamPolicyEvaluator} The narrower evaluator.
   */
  without(pattern) {
    return new IamPolicyEvaluator([
      {
        Statement: this.statements.flatMap((statement) => {
          if (statement.Effect !== 'Allow' || statement.Action === undefined) {
            return [statement];
          }
          const actions = [statement.Action]
            .flat()
            .filter((item) => item !== pattern);
          return actions.length === 0
            ? []
            : [{ ...statement, Action: actions }];
        }),
      },
    ]);
  }
}

/**
 * A policy template of the oidc-github module rendered as Terraform's `templatefile` renders it, for the two forms
 * the templates use: `${name}` and `${jsonencode(name)}`.
 */
export class PolicyTemplate {
  static FOLDER = 'backend/infra/terraform/modules/oidc-github/policies';
  static PLACEHOLDER = /\$\{(?:jsonencode\((\w+)\)|(\w+))\}/g;

  /**
   * @param {string} root Repository root.
   * @param {string} name File name under the policies folder, such as `boundary.json.tftpl`.
   */
  constructor(root, name) {
    this.name = name;
    this.text = readFileSync(join(root, PolicyTemplate.FOLDER, name), 'utf8');
  }

  /**
   * The placeholders the template uses.
   * @returns {string[]} Each variable name once, sorted.
   */
  variables() {
    return [
      ...new Set(
        [...this.text.matchAll(PolicyTemplate.PLACEHOLDER)].map(
          (match) => match[1] ?? match[2],
        ),
      ),
    ].sort();
  }

  /**
   * Replaces each placeholder with its value, as `templatefile` does, and parses the policy document.
   * @param {Record<string, string | string[]>} values A value for every placeholder.
   * @returns {{ Statement: object[] }} The policy document.
   * @throws Error when a placeholder has no value or the template uses another directive.
   */
  render(values) {
    if (this.text.includes('%{')) {
      throw new Error(`${this.name} uses a template directive`);
    }
    return JSON.parse(
      this.text.replace(PolicyTemplate.PLACEHOLDER, (_, encoded, plain) => {
        const value = values[encoded ?? plain];
        if (value === undefined) {
          throw new Error(
            `${this.name} uses ${encoded ?? plain} without a value`,
          );
        }
        return encoded === undefined ? String(value) : JSON.stringify(value);
      }),
    );
  }
}
