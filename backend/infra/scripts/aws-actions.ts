import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';

/** What deploy-actions.json says about the requests of one action. */
export type RequestOverride = {
  arns?: Record<string, string>;
  context?: Record<string, string | string[]>;
  skip?: string[];
  reason: string;
};

/** The AWS calls of a recording: `<service id>/<operation>` by stack and phase. */
export type RecordedCalls = Record<string, Record<string, string[]>>;

/** The content of deploy-actions.json. */
export type DeployActionsDocument = {
  reviewed: Record<string, { actions: string[]; reason: string }>;
  requests?: Record<string, RequestOverride>;
};

/** The resource types one action touches and whether it takes request tags. */
export type IamActionEntry = {
  requestTags: boolean;
  resources: { type: string; arn: string; taggable: boolean }[];
};

/** The content of iam-reference.json. */
export type IamReferenceDocument = { actions: Record<string, IamActionEntry> };

/** One service document of the AWS service authorization reference, as far as IamReference reads it. */
export type ServiceReference = {
  Actions: {
    Name: string;
    Resources?: { Name: string }[];
    ActionConditionKeys?: string[];
  }[];
  Resources: { Name: string; ARNFormats: string[]; ConditionKeys?: string[] }[];
};

/** The values the policies are rendered with. */
export type PolicyValues = {
  partition: string;
  region: string;
  account_id: string;
  name_prefix: string;
  boundary_arn: string;
};

/** One statement of an IAM policy document. */
export type PolicyStatement = {
  Effect: string;
  Action?: string | string[];
  NotAction?: string | string[];
  Resource?: string | string[];
  NotResource?: string | string[];
  Condition?: Record<string, Record<string, string | string[]>>;
};

/** An IAM policy document. */
export type PolicyDocument = { Statement: PolicyStatement | PolicyStatement[] };

/**
 * The AWS calls in the log that every Terraform run of a deploy appends to: each run starts with the `CLI args` line
 * of the core, which names its stack folder in `-chdir`, and the AWS provider writes the `rpc.method` field of every
 * SDK call it makes, as `<service id>/<operation>`.
 */
export class TerraformLogCalls {
  static CLI_ARGS = /\[INFO\]\s+CLI args: \[\]string\{(.*)\}\s*$/;
  static RPC_METHOD = /rpc\.method=(?:"([^"]+)"|(\S+))/g;
  static STACK = /^-chdir=.*\/stacks\/([^/]+)\/?$/;
  static CHUNK = 1 << 20;

  /**
   * The distinct calls of a log, by the stack each run names and its phase: `destroy` for a run with `destroy` or
   * `-destroy`, `apply` for any other, plans included. A run outside a stack folder is left out.
   * @param lines Lines of a `TF_LOG_PATH` file written with `TF_LOG_CORE=INFO` and `TF_LOG_PROVIDER=DEBUG`.
   * @returns Stack to phase to each `<service id>/<operation>` once, stacks and calls sorted.
   */
  static parse(
    lines: Iterable<string>,
  ): Record<string, Record<string, string[]>> {
    const found = new Map<string, Map<string, Set<string>>>();
    let current: Set<string> | null = null;
    for (const line of lines) {
      const cli = TerraformLogCalls.CLI_ARGS.exec(line);
      if (cli !== null) {
        current = TerraformLogCalls.runCalls(cli[1], found);
        continue;
      }
      if (current === null) continue;
      for (const match of line.matchAll(TerraformLogCalls.RPC_METHOD)) {
        current.add(match[1] ?? match[2]);
      }
    }
    return Object.fromEntries(
      [...found]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([stack, phases]) => [
          stack,
          Object.fromEntries(
            [...phases]
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([phase, calls]) => [phase, [...calls].sort()]),
          ),
        ]),
    );
  }

  /**
   * Reads a log file line by line, without holding it whole: a deploy writes gigabytes at debug level.
   * @param path Log file.
   * @returns Its lines.
   */
  static *lines(path: string): Generator<string> {
    const fd = openSync(path, 'r');
    try {
      const buffer = Buffer.alloc(TerraformLogCalls.CHUNK);
      const decoder = new StringDecoder('utf8');
      let rest = '';
      let read: number;
      while ((read = readSync(fd, buffer, 0, buffer.length, null)) > 0) {
        const parts = (rest + decoder.write(buffer.subarray(0, read))).split(
          '\n',
        );
        rest = parts.pop() ?? '';
        yield* parts;
      }
      rest += decoder.end();
      if (rest !== '') yield rest;
    } finally {
      closeSync(fd);
    }
  }

  private static runCalls(
    quoted: string,
    found: Map<string, Map<string, Set<string>>>,
  ): Set<string> | null {
    const args = JSON.parse(`[${quoted}]`) as string[];
    const stack = args
      .map((arg) => TerraformLogCalls.STACK.exec(arg)?.[1])
      .find((name) => name !== undefined);
    if (stack === undefined) return null;
    const phase = args.some((arg) => arg === 'destroy' || arg === '-destroy')
      ? 'destroy'
      : 'apply';
    const phases = found.get(stack) ?? new Map<string, Set<string>>();
    found.set(stack, phases);
    const calls = phases.get(phase) ?? new Set<string>();
    phases.set(phase, calls);
    return calls;
  }
}

/** The IAM action that authorizes each AWS SDK call. */
export class AwsActionNames {
  static PREFIXES: Record<string, string> = {
    ACM: 'acm',
    'API Gateway': 'apigateway',
    ApiGatewayV2: 'apigateway',
    'Application Auto Scaling': 'application-autoscaling',
    Budgets: 'budgets',
    CloudFormation: 'cloudformation',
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
    'S3 Control': 's3',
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
    ServerlessApplicationRepository: 'serverlessrepo',
    Scheduler: 'scheduler',
  };

  static UNAUTHORIZED = ['STS/GetCallerIdentity'];

  static RENAMES: Record<string, Record<string, string[]>> = {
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
      PutObjectLockConfiguration: ['PutBucketObjectLockConfiguration'],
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
    lambda: {
      Invoke: ['InvokeFunction'],
    },
    cloudfront: {
      CreateDistributionWithTags: ['CreateDistribution', 'TagResource'],
    },
  };

  static HTTP_VERBS: [RegExp, string][] = [
    [/^(Get|List)/, 'GET'],
    [/^(Create|Tag)/, 'POST'],
    [/^(Import|Reimport)/, 'PUT'],
    [/^Update/, 'PATCH'],
    [/^(Delete|Untag)/, 'DELETE'],
  ];

  /**
   * The IAM actions one SDK call needs.
   * @param call `<service id>/<operation>`, as the provider logs it.
   * @returns `<prefix>:<action>` names; none for a call that needs no permission.
   * @throws Error for a service id with no IAM prefix here, so a new service is mapped before it is trusted.
   */
  static of(call: string): string[] {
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
 * The actions of the deploy role: the calls `emulator:deploy --record` recorded per stack and phase, and the reviewed
 * list for what the recording cannot see, from
 * `backend/infra/emulator/deploy-actions.json`.
 */
export class DeployActions {
  static FILE = 'backend/infra/emulator/deploy-actions.json';
  /** Name of the file `emulator:deploy --record` writes in its work folder. */
  static RECORDED_FILE = 'recorded.json';
  document: DeployActionsDocument;
  recorded: RecordedCalls;

  /**
   * @param document The content of deploy-actions.json.
   * @param recorded The calls of a recording, by stack and phase; empty without one.
   */
  constructor(document: DeployActionsDocument, recorded: RecordedCalls = {}) {
    this.document = document;
    this.recorded = recorded;
  }

  /**
   * Reads deploy-actions.json of the repository and, when given, the calls a recording wrote.
   * @param root Repository root.
   * @param recordedFile The `recorded.json` of an `emulator:deploy --record` run.
   * @returns Its actions.
   */
  static read(root: string, recordedFile?: string): DeployActions {
    const recorded =
      recordedFile === undefined
        ? {}
        : (JSON.parse(readFileSync(recordedFile, 'utf8')) as RecordedCalls);
    return new DeployActions(
      JSON.parse(readFileSync(join(root, DeployActions.FILE), 'utf8')),
      recorded,
    );
  }

  /**
   * Every IAM action the recorded calls need, with the stack and phase that made each first.
   * @returns Action to `<stack> <phase>`.
   */
  recordedActions(): Map<string, string> {
    const actions = new Map<string, string>();
    for (const [stack, phases] of Object.entries(this.recorded)) {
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
   * @returns Action to entry.
   */
  reviewedActions(): Map<string, string> {
    const actions = new Map<string, string>();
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
   * @returns Action to where it comes from.
   */
  all(): Map<string, string> {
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
  document: IamReferenceDocument;

  /**
   * @param document The file content.
   */
  constructor(document: IamReferenceDocument) {
    this.document = document;
  }

  /**
   * Reads the file of the repository.
   * @param root Repository root.
   * @returns Its entries.
   */
  static read(root: string): IamReference {
    return new IamReference(
      JSON.parse(readFileSync(join(root, IamReference.FILE), 'utf8')),
    );
  }

  /**
   * Keeps from the service reference only what the given actions need.
   * @param services The reference document of each IAM prefix, as the SOURCE URL serves
   *   it under `<prefix>/<prefix>.json`, with its `Actions` and `Resources`.
   * @param actions `<prefix>:<action>` names.
   * @returns One entry per action, sorted by name.
   * @throws Error naming every action the reference does not list.
   */
  static extract(
    services: Record<string, ServiceReference>,
    actions: string[],
  ): IamReference {
    const sorted = [...new Set(actions)].sort();
    const find = (
      action: string,
    ): ServiceReference['Actions'][number] | undefined => {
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
      const entry = find(action)!;
      const resources = (entry.Resources ?? []).map(({ Name }) => {
        const type = service.Resources.find(
          (candidate) => candidate.Name === Name,
        )!;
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
   * @param action `<prefix>:<action>`.
   * @returns Its entry.
   * @throws Error for an action the file does not hold, so a new action is extracted before it is trusted.
   */
  entry(action: string): IamActionEntry {
    const entry = this.document.actions[action];
    if (entry === undefined) {
      throw new Error(
        `${IamReference.FILE} has no ${action}: run node backend/infra/scripts/iam-reference-cli.ts with the recorded.json of the emulator-deploy job`,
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
  values: PolicyValues;
  overrides: Record<string, RequestOverride>;
  reference: IamReference;

  /**
   * @param reference The resource types of each action.
   * @param overrides The `requests` of deploy-actions.json, by action.
   * @param values The values the policies are rendered with.
   */
  constructor(
    reference: IamReference,
    overrides: Record<string, RequestOverride>,
    values: PolicyValues,
  ) {
    this.reference = reference;
    this.overrides = overrides;
    this.values = values;
  }

  /**
   * The requests of one action.
   * @param action `<prefix>:<action>`.
   * @returns One per resource type, or one on `*` for an action without a resource type.
   */
  of(action: string): IamRequest[] {
    const entry = this.reference.entry(action);
    const override: Partial<RequestOverride> = this.overrides[action] ?? {};
    const context: Record<string, string | string[]> = {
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
   * @param format Such as `arn:${Partition}:kms:${Region}:${Account}:alias/${Alias}`.
   * @returns The ARN.
   */
  arn(format: string): string {
    const known: Record<string, string> = {
      Partition: this.values.partition,
      Region: this.values.region,
      Account: this.values.account_id,
      NamePrefix: this.values.name_prefix,
    };
    return format.replace(
      /\$\{(\w+)\}/g,
      (_, part: string) =>
        known[part] ?? `${this.values.name_prefix}${DeployRequests.NAMED}`,
    );
  }
}

/** One request IAM authorizes: an action on one resource, with the values of its condition keys. */
export class IamRequest {
  context: Map<string, string[]>;
  resource: string;
  action: string;
  /**
   * @param action `<prefix>:<action>`.
   * @param resource The resource ARN, or `*` for an action without a resource.
   * @param context Condition keys and their values.
   */
  constructor(
    action: string,
    resource: string,
    context: Record<string, string | string[]> = {},
  ) {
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
   * @param key The key, in any case, as IAM compares keys.
   * @returns Its values, or undefined when the request does not carry it.
   */
  values(key: string): string[] | undefined {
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
   * @param block The `Condition` of the statement.
   * @param request The request.
   * @returns True when the statement applies to the request.
   */
  static hold(
    block: Record<string, Record<string, string | string[]>> | undefined,
    request: IamRequest,
  ): boolean {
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
   * @param operator Such as `StringEquals` or `ForAllValues:StringNotEquals`.
   * @param expected The values of the policy.
   * @param values The values of the request, undefined when it does not carry the key.
   * @returns The result IAM gives, a negated operator holding on a missing key.
   * @throws Error for an operator outside `OPERATORS`, so a new one is modeled before it is trusted.
   */
  static test(
    operator: string,
    expected: string[],
    values: string[] | undefined,
  ): boolean {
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
    const holds = (value: string): boolean =>
      IamConditions.compare(name, value, expected);
    if (all) return values.every(holds);
    if (any) return values.some(holds);
    return negated ? values.every(holds) : values.some(holds);
  }

  /**
   * One value against the values of the policy.
   * @param name The operator without qualifiers, one of `OPERATORS`.
   * @param value The value of the request.
   * @param expected The values of the policy.
   * @returns True when the operator holds.
   */
  static compare(name: string, value: string, expected: string[]): boolean {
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
  statements: PolicyStatement[];

  /**
   * @param documents The policies that together grant the actions.
   */
  constructor(documents: PolicyDocument[]) {
    this.statements = documents.flatMap((document) =>
      [document.Statement].flat(),
    );
  }

  /**
   * Whether an action pattern of IAM matches an action, ignoring case as IAM does.
   * @param pattern Such as `ec2:Describe*`.
   * @param action Such as `ec2:DescribeVpcs`.
   * @returns True on a match.
   */
  static matches(pattern: string, action: string): boolean {
    return IamPolicyEvaluator.wildcard(pattern, 'i').test(action);
  }

  /**
   * The regular expression of an IAM pattern, where `*` matches any run of characters and `?` one character.
   * @param pattern The pattern.
   * @param flags Flags of the expression, `i` to ignore case.
   * @returns An expression anchored at both ends.
   */
  static wildcard(pattern: string, flags: string): RegExp {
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
   * @param pattern Such as `arn:aws:s3:::node-template-dev-*`.
   * @param resource Such as `arn:aws:s3:::node-template-dev-web`.
   * @returns True on a match.
   */
  static covers(pattern: string, resource: string): boolean {
    return IamPolicyEvaluator.wildcard(pattern, '').test(resource);
  }

  /**
   * Whether a statement names a resource through `Resource` or `NotResource`.
   * @param statement The statement, with its `Resource` or `NotResource` patterns.
   * @param resource The resource ARN, or `*`.
   * @returns True when the statement applies to the resource.
   */
  static reaches(statement: PolicyStatement, resource: string): boolean {
    if (statement.NotResource !== undefined) {
      return ![statement.NotResource]
        .flat()
        .some((pattern) => IamPolicyEvaluator.covers(pattern, resource));
    }
    return [statement.Resource as string | string[]]
      .flat()
      .some((pattern) => IamPolicyEvaluator.covers(pattern, resource));
  }

  /**
   * Whether the documents allow one request: an `Allow` applies to it and no `Deny` does.
   * @param request The action, its resource and its condition keys.
   * @returns True when allowed.
   */
  permits(request: IamRequest): boolean {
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
   * @param statement The statement, with its `Action` or `NotAction` patterns.
   * @param action The action.
   * @returns True when the statement applies to the action.
   */
  static names(statement: PolicyStatement, action: string): boolean {
    if (statement.NotAction !== undefined) {
      return ![statement.NotAction]
        .flat()
        .some((pattern) => IamPolicyEvaluator.matches(pattern, action));
    }
    return [statement.Action as string | string[]]
      .flat()
      .some((pattern) => IamPolicyEvaluator.matches(pattern, action));
  }

  /**
   * Whether the documents allow an action for some resource.
   * @param action The action.
   * @returns True when an `Allow` names it and no unconditional `Deny` on every resource does.
   */
  allows(action: string): boolean {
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
   * @returns Each pattern once.
   */
  allowedPatterns(): string[] {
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
   * @param pattern The pattern to take out.
   * @returns The narrower evaluator.
   */
  without(pattern: string): IamPolicyEvaluator {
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
  text: string;
  name: string;

  /**
   * @param root Repository root.
   * @param name File name under the policies folder, such as `boundary.json.tftpl`.
   */
  constructor(root: string, name: string) {
    this.name = name;
    this.text = readFileSync(join(root, PolicyTemplate.FOLDER, name), 'utf8');
  }

  /**
   * The placeholders the template uses.
   * @returns Each variable name once, sorted.
   */
  variables(): string[] {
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
   * @param values A value for every placeholder.
   * @returns The policy document.
   * @throws Error when a placeholder has no value or the template uses another directive.
   */
  render(values: Record<string, string | string[]>): PolicyDocument {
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
