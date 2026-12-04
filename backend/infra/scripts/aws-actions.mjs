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
   *   reviewed: Record<string, { actions: string[], reason: string }>,
   *   requests?: Record<string, { arns?: Record<string, string>, context?: Record<string, string | string[]>,
   *     skip?: string[], reason: string }> }} document The file content.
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
 * The resource types and tag support of each deploy action, extracted from the AWS service authorization reference
 * into `backend/infra/emulator/iam-reference.json`, so a request can be built for every resource an action touches.
 */
export class IamReference {
  static FILE = 'backend/infra/emulator/iam-reference.json';
  static SOURCE = 'https://servicereference.us-east-1.amazonaws.com/v1';
  static RESOURCE_TAG = 'aws:ResourceTag/${TagKey}';
  static REQUEST_TAG = 'aws:RequestTag/${TagKey}';

  /**
   * @param {{ actions: Record<string, { requestTags: boolean,
   *   resources: { type: string, arn: string, taggable: boolean }[] }> }} document The file content.
   */
  constructor(document) {
    this.document = document;
  }

  /**
   * Reads the file of the repository.
   * @param {string} root Repository root.
   * @returns {IamReference} Its entries.
   */
  static read(root) {
    return new IamReference(
      JSON.parse(readFileSync(join(root, IamReference.FILE), 'utf8')),
    );
  }

  /**
   * Keeps from the service reference only what the given actions need.
   * @param {Record<string, object>} services The reference document of each IAM prefix, as the SOURCE URL serves
   *   it under `<prefix>/<prefix>.json`, with its `Actions` and `Resources`.
   * @param {string[]} actions `<prefix>:<action>` names.
   * @returns {IamReference} One entry per action, sorted by name.
   * @throws Error naming every action the reference does not list.
   */
  static extract(services, actions) {
    const sorted = [...new Set(actions)].sort();
    const find = (action) => {
      const [prefix, name] = action.split(':');
      return services[prefix]?.Actions.find(
        (candidate) => candidate.Name.toLowerCase() === name.toLowerCase(),
      );
    };
    const unknown = sorted.filter((action) => find(action) === undefined);
    if (unknown.length > 0) {
      throw new Error(
        `the service reference has no action ${unknown.join(', ')}`,
      );
    }
    const entries = sorted.map((action) => {
      const service = services[action.split(':')[0]];
      const entry = find(action);
      const resources = (entry.Resources ?? []).map(({ Name }) => {
        const type = service.Resources.find(
          (candidate) => candidate.Name === Name,
        );
        return {
          type: Name,
          arn: type.ARNFormats[0],
          taggable: (type.ConditionKeys ?? []).includes(
            IamReference.RESOURCE_TAG,
          ),
        };
      });
      return [
        action,
        {
          requestTags: (entry.ActionConditionKeys ?? []).includes(
            IamReference.REQUEST_TAG,
          ),
          resources,
        },
      ];
    });
    return new IamReference({ actions: Object.fromEntries(entries) });
  }

  /**
   * The entry of one action.
   * @param {string} action `<prefix>:<action>`.
   * @returns {{ requestTags: boolean, resources: { type: string, arn: string, taggable: boolean }[] }} Its entry.
   * @throws Error for an action the file does not hold, so a new action is extracted before it is trusted.
   */
  entry(action) {
    const entry = this.document.actions[action];
    if (entry === undefined) {
      throw new Error(
        `${IamReference.FILE} has no ${action}: run node backend/infra/scripts/iam-reference-cli.mjs`,
      );
    }
    return entry;
  }
}

/**
 * The requests a deploy makes for one action: one per resource type the action touches, named under `name_prefix`
 * as the stacks name their resources, with the `NamePrefix` tag the providers of every stack add where the resource
 * type or the action takes tags, and the boundary every role of the stacks carries. The `requests` of
 * deploy-actions.json replace the ARN of a resource type the stacks do not name under the prefix, add the condition
 * keys an action carries and skip the resource types no call of the stacks touches.
 */
export class DeployRequests {
  static TAG = 'NamePrefix';
  static NAMED = '-sample';

  /**
   * @param {IamReference} reference The resource types of each action.
   * @param {Record<string, { arns?: Record<string, string>, context?: Record<string, string | string[]>,
   *   skip?: string[], reason: string }>} overrides The `requests` of deploy-actions.json, by action.
   * @param {{ partition: string, region: string, account_id: string, name_prefix: string,
   *   boundary_arn: string }} values The values the policies are rendered with.
   */
  constructor(reference, overrides, values) {
    this.reference = reference;
    this.overrides = overrides;
    this.values = values;
  }

  /**
   * The requests of one action.
   * @param {string} action `<prefix>:<action>`.
   * @returns {IamRequest[]} One per resource type, or one on `*` for an action without a resource type.
   */
  of(action) {
    const entry = this.reference.entry(action);
    const override = this.overrides[action] ?? {};
    const context = {
      ...(entry.requestTags
        ? {
            [`aws:RequestTag/${DeployRequests.TAG}`]: this.values.name_prefix,
            'aws:TagKeys': [DeployRequests.TAG],
          }
        : {}),
      ...(action.startsWith('iam:')
        ? { 'iam:PermissionsBoundary': this.values.boundary_arn }
        : {}),
      ...Object.fromEntries(
        Object.entries(override.context ?? {}).map(([key, value]) => [
          key,
          [value].flat().map((item) => this.arn(item)),
        ]),
      ),
    };
    if (entry.resources.length === 0) {
      return [new IamRequest(action, '*', context)];
    }
    return entry.resources
      .filter(({ type }) => !(override.skip ?? []).includes(type))
      .map(
        ({ type, arn, taggable }) =>
          new IamRequest(action, this.arn(override.arns?.[type] ?? arn), {
            ...(taggable
              ? {
                  [`aws:ResourceTag/${DeployRequests.TAG}`]:
                    this.values.name_prefix,
                }
              : {}),
            ...context,
          }),
      );
  }

  /**
   * Fills an ARN format of the reference: partition, region, account and `NamePrefix` from the values, every other part with a
   * name under `name_prefix`.
   * @param {string} format Such as `arn:${Partition}:kms:${Region}:${Account}:alias/${Alias}`.
   * @returns {string} The ARN.
   */
  arn(format) {
    const known = {
      Partition: this.values.partition,
      Region: this.values.region,
      Account: this.values.account_id,
      NamePrefix: this.values.name_prefix,
    };
    return format.replace(
      /\$\{(\w+)\}/g,
      (_, part) =>
        known[part] ?? `${this.values.name_prefix}${DeployRequests.NAMED}`,
    );
  }
}

/** One request IAM authorizes: an action on one resource, with the values of its condition keys. */
export class IamRequest {
  /**
   * @param {string} action `<prefix>:<action>`.
   * @param {string} resource The resource ARN, or `*` for an action without a resource.
   * @param {Record<string, string | string[]>} context Condition keys and their values.
   */
  constructor(action, resource, context = {}) {
    this.action = action;
    this.resource = resource;
    this.context = new Map(
      Object.entries(context).map(([key, value]) => [
        key.toLowerCase(),
        [value].flat().map(String),
      ]),
    );
  }

  /**
   * The values of a condition key.
   * @param {string} key The key, in any case, as IAM compares keys.
   * @returns {string[] | undefined} Its values, or undefined when the request does not carry it.
   */
  values(key) {
    return this.context.get(key.toLowerCase());
  }
}

/** The condition operators of IAM, with their set qualifiers, `IfExists` and their behavior on a missing key. */
export class IamConditions {
  static ALL = 'ForAllValues:';
  static ANY = 'ForAnyValue:';
  static IF_EXISTS = 'IfExists';
  static OPERATORS = [
    'StringEquals',
    'StringNotEquals',
    'StringLike',
    'StringNotLike',
    'ArnEquals',
    'ArnNotEquals',
    'ArnLike',
    'ArnNotLike',
    'Bool',
  ];

  /**
   * Whether every condition of a statement holds for a request.
   * @param {Record<string, Record<string, string | string[]>> | undefined} block The `Condition` of the statement.
   * @param {IamRequest} request The request.
   * @returns {boolean} True when the statement applies to the request.
   */
  static hold(block, request) {
    return Object.entries(block ?? {}).every(([operator, keys]) =>
      Object.entries(keys).every(([key, expected]) =>
        IamConditions.test(
          operator,
          [expected].flat().map(String),
          request.values(key),
        ),
      ),
    );
  }

  /**
   * One operator on one key.
   * @param {string} operator Such as `StringEquals` or `ForAllValues:StringNotEquals`.
   * @param {string[]} expected The values of the policy.
   * @param {string[] | undefined} values The values of the request, undefined when it does not carry the key.
   * @returns {boolean} The result IAM gives, a negated operator holding on a missing key.
   * @throws Error for an operator outside `OPERATORS`, so a new one is modeled before it is trusted.
   */
  static test(operator, expected, values) {
    const all = operator.startsWith(IamConditions.ALL);
    const any = operator.startsWith(IamConditions.ANY);
    const qualified = operator.slice(
      all ? IamConditions.ALL.length : any ? IamConditions.ANY.length : 0,
    );
    const ifExists = qualified.endsWith(IamConditions.IF_EXISTS);
    const name = ifExists
      ? qualified.slice(0, -IamConditions.IF_EXISTS.length)
      : qualified;
    if (!IamConditions.OPERATORS.includes(name)) {
      throw new Error(`the IAM condition operator ${name} is not modeled`);
    }
    const negated = name.includes('Not');
    if (values === undefined || values.length === 0) {
      return all || (!any && (ifExists || negated));
    }
    const holds = (value) => IamConditions.compare(name, value, expected);
    if (all) return values.every(holds);
    if (any) return values.some(holds);
    return negated ? values.every(holds) : values.some(holds);
  }

  /**
   * One value against the values of the policy.
   * @param {string} name The operator without qualifiers, one of `OPERATORS`.
   * @param {string} value The value of the request.
   * @param {string[]} expected The values of the policy.
   * @returns {boolean} True when the operator holds.
   */
  static compare(name, value, expected) {
    const like = expected.some((pattern) =>
      IamPolicyEvaluator.covers(pattern, value),
    );
    const equal = expected.includes(value);
    switch (name) {
      case 'StringEquals':
      case 'ArnEquals':
        return equal;
      case 'StringNotEquals':
      case 'ArnNotEquals':
        return !equal;
      case 'StringLike':
      case 'ArnLike':
        return like;
      case 'StringNotLike':
      case 'ArnNotLike':
        return !like;
      default:
        return expected.includes(value.toLowerCase());
    }
  }
}

/**
 * Evaluates IAM policy documents at two levels. `allows` works on actions alone: whether some statement allows an
 * action and no statement without a condition denies it on every resource. `permits` evaluates one request with its
 * resource and condition keys, as IAM does for the policies of one principal: an explicit deny wins, then an allow.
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
    return IamPolicyEvaluator.wildcard(pattern, 'i').test(action);
  }

  /**
   * The regular expression of an IAM pattern, where `*` matches any run of characters and `?` one character.
   * @param {string} pattern The pattern.
   * @param {string} flags Flags of the expression, `i` to ignore case.
   * @returns {RegExp} An expression anchored at both ends.
   */
  static wildcard(pattern, flags) {
    const expression = pattern
      .split('*')
      .map((part) =>
        part
          .split('?')
          .map((text) => text.replace(/[.+^${}()|[\]\\]/g, '\\$&'))
          .join('.'),
      )
      .join('.*');
    return new RegExp(`^${expression}$`, flags);
  }

  /**
   * Whether an ARN pattern of IAM matches a resource, with the case of the ARN as IAM compares resources.
   * @param {string} pattern Such as `arn:aws:s3:::node-template-dev-*`.
   * @param {string} resource Such as `arn:aws:s3:::node-template-dev-web`.
   * @returns {boolean} True on a match.
   */
  static covers(pattern, resource) {
    return IamPolicyEvaluator.wildcard(pattern, '').test(resource);
  }

  /**
   * Whether a statement names a resource through `Resource` or `NotResource`.
   * @param {object} statement The statement, with its `Resource` or `NotResource` patterns.
   * @param {string} resource The resource ARN, or `*`.
   * @returns {boolean} True when the statement applies to the resource.
   */
  static reaches(statement, resource) {
    if (statement.NotResource !== undefined) {
      return ![statement.NotResource]
        .flat()
        .some((pattern) => IamPolicyEvaluator.covers(pattern, resource));
    }
    return [statement.Resource]
      .flat()
      .some((pattern) => IamPolicyEvaluator.covers(pattern, resource));
  }

  /**
   * Whether the documents allow one request: an `Allow` applies to it and no `Deny` does.
   * @param {IamRequest} request The action, its resource and its condition keys.
   * @returns {boolean} True when allowed.
   */
  permits(request) {
    const applying = this.statements.filter(
      (statement) =>
        IamPolicyEvaluator.names(statement, request.action) &&
        IamPolicyEvaluator.reaches(statement, request.resource) &&
        IamConditions.hold(statement.Condition, request),
    );
    return (
      !applying.some((statement) => statement.Effect === 'Deny') &&
      applying.some((statement) => statement.Effect === 'Allow')
    );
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
