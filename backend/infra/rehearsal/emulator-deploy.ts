import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type {
  CommandOptions,
  CommandRunner,
} from '../scripts/command-runner.ts';
import { DeployActions, TerraformLogCalls } from '../scripts/aws-actions.ts';
import type { EmulatorStack } from './emulator.ts';

/**
 * Deploys one environment to the full profile of the emulator with the steps of `deploy.yml` and nothing else: the
 * state bucket an account bootstrap creates, the first apply of the global stack, `read-global-outputs.sh`,
 * `publish-service.sh` for every service and the artifact manifest, then `deploy-environment.sh` in preview and in
 * deploy mode, which applies every stack, runs the one-off tasks on ECS, waits for the services and their targets and
 * runs deploy-smoke against the public API. The scripts reach the emulator through the variables of `emulator:env`
 * and the account of the environment alone, as they reach AWS through a session; nothing in them knows the emulator.
 * With `destroy`, every stack is destroyed afterwards, services first. With `record`, every Terraform run logs its AWS
 * calls, and a run that applied and destroyed every stack writes them to `recorded` of deploy-actions.json.
 */
export class EmulatorDeploy {
  root: string;
  environment: string;
  stack: Pick<EmulatorStack, 'up' | 'hostEnvironment'>;
  runner: CommandRunner;
  log: (line: string) => void;
  env: NodeJS.ProcessEnv;
  workDir: string;
  destroy: boolean;
  record: boolean;
  actionsFile: string;

  static ACCOUNTS: Record<string, string> = {
    dev: '000000000000',
    staging: '000000000002',
    prod: '000000000003',
  };
  static SECRET = 'test';
  static SCRIPTS = 'backend/infra/scripts';
  static ENVIRONMENTS = 'backend/infra/terraform/environments';
  static SHARED_STACKS = [
    'global',
    'network',
    'platform',
    'data',
    'messaging',
    'edge',
  ];
  static SERVICE_STACKS = ['service-base', 'service'];
  static PHASES = ['apply', 'destroy'];
  static ACTION_LOG = 'terraform.log';
  static PARTIAL_ACTIONS = 'recorded.json';
  static TOOLS = ['terraform', 'crane', 'docker', 'aws', 'zip'];
  static GLOBAL_STATE = 'global/terraform.tfstate';
  static PLUGIN_CACHE = 'terraform-plugin-cache';
  static NO_PROXY = { HTTPS_PROXY: '', HTTP_PROXY: '', NODE_USE_ENV_PROXY: '' };
  static CLEARED = [
    'AWS_PROFILE',
    'AWS_SESSION_TOKEN',
    'AWS_SHARED_CREDENTIALS_FILE',
    'AWS_CONFIG_FILE',
    'GITHUB_ENV',
    'GITHUB_ACTIONS',
  ];

  /**
   * @param options The repository root, the environment whose values deploy, the emulator stack, the command runner,
   *   the log, the environment of this process (its PATH reaches the tools), the work folder, whether every
   *   stack is destroyed at the end, whether the AWS calls are recorded, and the deploy-actions.json they go to.
   */
  constructor(options: {
    root: string;
    environment: string;
    stack: Pick<EmulatorStack, 'up' | 'hostEnvironment'>;
    runner: CommandRunner;
    log: (line: string) => void;
    env: NodeJS.ProcessEnv;
    workDir: string;
    destroy: boolean;
    record?: boolean;
    actionsFile?: string;
  }) {
    this.root = options.root;
    this.environment = options.environment;
    this.stack = options.stack;
    this.runner = options.runner;
    this.log = options.log;
    this.env = options.env;
    this.workDir = options.workDir;
    this.destroy = options.destroy;
    this.record = options.record ?? false;
    this.actionsFile =
      options.actionsFile ?? join(options.root, DeployActions.FILE);
  }

  /**
   * Runs the deploy, and the destroy when asked, even after a failed deploy, then writes the recorded calls when asked.
   * @returns The exit code.
   */
  run(): number {
    let code = 0;
    if (this.record) rmSync(this.actionLog(), { force: true });
    try {
      this.expectTools();
      this.stack.up();
      this.deploy();
      this.log(`== ${this.environment} is deployed on the emulator`);
    } catch (error) {
      this.log((error as Error).message);
      code = 1;
    }
    if (this.destroy) {
      try {
        this.destroyAll();
      } catch (error) {
        this.log((error as Error).message);
        code = 1;
      }
    }
    if (this.record) this.writeRecordedActions(code === 0);
    return code;
  }

  /**
   * The log every Terraform run of a recording appends to.
   * @returns Its path.
   */
  actionLog(): string {
    return join(this.workDir, EmulatorDeploy.ACTION_LOG);
  }

  /**
   * Writes the AWS calls of the Terraform runs, by stack and phase, to `recorded` of deploy-actions.json, keeping the
   * rest of the file, when the run succeeded and applied and destroyed every stack; any other run writes them to
   * `recorded.json` of the work folder. The log is removed afterwards.
   * @param succeeded Whether the deploy and the destroy succeeded.
   */
  writeRecordedActions(succeeded: boolean) {
    const recorded = existsSync(this.actionLog())
      ? TerraformLogCalls.parse(TerraformLogCalls.lines(this.actionLog()))
      : {};
    const complete =
      succeeded &&
      [...EmulatorDeploy.SHARED_STACKS, ...EmulatorDeploy.SERVICE_STACKS].every(
        (stack) =>
          EmulatorDeploy.PHASES.every(
            (phase) => recorded[stack]?.[phase] !== undefined,
          ),
      );
    const file = complete
      ? this.actionsFile
      : join(this.workDir, EmulatorDeploy.PARTIAL_ACTIONS);
    const document = complete
      ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>)
      : {};
    document.recorded = recorded;
    mkdirSync(this.workDir, { recursive: true });
    writeFileSync(file, `${JSON.stringify(document, null, 2)}\n`);
    rmSync(this.actionLog(), { force: true });
    this.log(
      complete
        ? `== the AWS calls of every stack are in ${file}`
        : `== not every stack was applied and destroyed from a reset: the AWS calls are in ${file}`,
    );
  }

  /** Runs every step of the deploy in the order of deploy.yml. */
  deploy() {
    mkdirSync(this.variables().TF_PLUGIN_CACHE_DIR!, { recursive: true });
    this.ensureStateBucket();
    this.applyGlobalOnce();
    const outputs = this.globalOutputs();
    const manifest = this.publish(outputs);
    const preview = join(this.workDir, 'preview');
    rmSync(preview, { recursive: true, force: true });
    for (const mode of ['preview', 'deploy']) {
      this.script('deploy-environment.sh', [this.environment, mode], {
        ...outputs,
        MANIFEST: manifest,
        PREVIEW_DIR: preview,
        PLAN_DIR: join(this.workDir, 'plans'),
      });
    }
  }

  /**
   * The account of the environment: LocalStack takes a 12-digit access key as the account id, so each environment
   * keeps its resources apart, as an AWS account per environment does.
   * @returns The account id.
   * @throws Error when the environment has no emulated account.
   */
  account(): string {
    const account = EmulatorDeploy.ACCOUNTS[this.environment];
    if (account === undefined) {
      throw new Error(
        `${this.environment} has no emulated account: one of ${Object.keys(EmulatorDeploy.ACCOUNTS).join(', ')}`,
      );
    }
    return account;
  }

  /**
   * The variables of every script: those of this process without any AWS session or CI file, the variables of
   * `emulator:env`, the credentials of the account of the environment, one provider plugin cache for every
   * Terraform run and, when recording, the log levels that name the stack of each run and its AWS calls.
   * @returns Variables by name.
   */
  variables(): NodeJS.ProcessEnv {
    const inherited = Object.fromEntries(
      Object.entries(this.env).filter(
        ([name]) => !EmulatorDeploy.CLEARED.includes(name),
      ),
    );
    return {
      ...inherited,
      ...this.stack.hostEnvironment(),
      AWS_ACCESS_KEY_ID: this.account(),
      AWS_SECRET_ACCESS_KEY: EmulatorDeploy.SECRET,
      ARTIFACTS_DIR: join(this.workDir, 'artifacts'),
      TF_PLUGIN_CACHE_DIR:
        this.env.TF_PLUGIN_CACHE_DIR ||
        join(this.workDir, '..', EmulatorDeploy.PLUGIN_CACHE),
      NX_DAEMON: 'false',
      ...(this.record
        ? {
            TF_LOG_CORE: 'INFO',
            TF_LOG_PROVIDER: 'DEBUG',
            TF_LOG_PATH: this.actionLog(),
          }
        : {}),
    };
  }

  /**
   * Fails before any call when a tool the scripts run is not on the PATH.
   * @throws Error naming the missing tools.
   */
  expectTools() {
    const missing = EmulatorDeploy.TOOLS.filter(
      (tool) =>
        this.runner.run('sh', ['-c', `command -v ${tool}`], { env: this.env })
          .status !== 0,
    );
    if (missing.length > 0) {
      throw new Error(
        `Put ${missing.join(', ')} on the PATH: the pipeline scripts run them (docker may be the Podman shim)`,
      );
    }
  }

  /**
   * Runs a command with the variables of the deploy and fails when it fails.
   * @param command Executable.
   * @param args Arguments.
   * @param variables Variables added to those of the deploy.
   * @param options More options of the runner.
   * @returns The result.
   */
  must(
    command: string,
    args: string[],
    variables: Record<string, string> = {},
    options: CommandOptions = {},
  ) {
    const result = this.runner.run(command, args, {
      cwd: this.root,
      env: { ...this.variables(), ...variables },
      ...options,
    });
    if (result.status !== 0) {
      throw new Error(`${command} ${args.join(' ')} exited ${result.status}`);
    }
    return result;
  }

  /**
   * Runs a pipeline script of the repository, its output on this terminal.
   * @param name Script under backend/infra/scripts.
   * @param args Arguments.
   * @param variables Variables added to those of the deploy.
   */
  script(name: string, args: string[], variables: Record<string, string> = {}) {
    this.log(`== ${name} ${args.join(' ')}`);
    this.must(
      'bash',
      [join(this.root, EmulatorDeploy.SCRIPTS, name), ...args],
      { ENV: this.environment, ...variables },
      { inherit: true },
    );
  }

  /**
   * The value of a key of a backend.tfvars of the environment.
   * @param stack Folder of the environment, `global` or `services/<service>`.
   * @param key Key.
   * @returns The value.
   */
  backendValue(stack: string, key: string): string {
    const text = readFileSync(
      join(
        this.root,
        EmulatorDeploy.ENVIRONMENTS,
        this.environment,
        stack,
        'backend.tfvars',
      ),
      'utf8',
    );
    const match = new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm').exec(text);
    if (match === null)
      throw new Error(
        `${stack}/backend.tfvars of ${this.environment} has no ${key}`,
      );
    return match[1];
  }

  /** Creates the Terraform state bucket of the account once, as its bootstrap does before the first global apply. */
  ensureStateBucket() {
    const bucket = this.backendValue('global', 'bucket');
    const region = this.backendValue('global', 'region');
    const found = this.runner.run(
      'aws',
      ['s3api', 'head-bucket', '--bucket', bucket],
      { env: this.variables() },
    );
    if (found.status === 0) return;
    this.log(`== state bucket ${bucket}`);
    this.must('aws', [
      's3api',
      'create-bucket',
      '--bucket',
      bucket,
      '--region',
      region,
    ]);
    this.must('aws', [
      's3api',
      'put-bucket-versioning',
      '--bucket',
      bucket,
      '--versioning-configuration',
      'Status=Enabled',
    ]);
  }

  /** Applies the global stack when it has no state yet, as the first deploy of an account does by hand. */
  applyGlobalOnce() {
    const bucket = this.backendValue('global', 'bucket');
    const state = this.runner.run(
      'aws',
      [
        's3api',
        'head-object',
        '--bucket',
        bucket,
        '--key',
        EmulatorDeploy.GLOBAL_STATE,
      ],
      {
        env: this.variables(),
      },
    );
    if (state.status === 0) return;
    const plans = join(this.workDir, 'plans');
    mkdirSync(plans, { recursive: true });
    for (const action of ['plan', 'apply']) {
      this.script('deploy-aws.sh', [action, 'global'], { PLAN_DIR: plans });
    }
  }

  /**
   * Reads the artifacts bucket and the ECR prefix the global stack outputs, as `read-global-outputs.sh` prints them.
   * @returns ARTIFACTS_BUCKET and ECR_PREFIX.
   */
  globalOutputs(): Record<string, string> {
    const result = this.must('bash', [
      join(this.root, EmulatorDeploy.SCRIPTS, 'read-global-outputs.sh'),
      this.environment,
    ]);
    const values = Object.fromEntries(
      result.stdout
        .split('\n')
        .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
        .filter((match): match is RegExpExecArray => match !== null)
        .map((match) => [match[1], match[2]]),
    );
    if (!values.ARTIFACTS_BUCKET || !values.ECR_PREFIX) {
      throw new Error(
        'read-global-outputs.sh printed no ARTIFACTS_BUCKET or ECR_PREFIX',
      );
    }
    return {
      ARTIFACTS_BUCKET: values.ARTIFACTS_BUCKET,
      ECR_PREFIX: values.ECR_PREFIX,
    };
  }

  /**
   * The artifact variables verify-artifacts.sh wrote for a service, `TF_VAR_image` and `TF_VAR_lambda_package`.
   * @param service Service name.
   * @returns Variables by name; none when the deploy did not get to write them.
   */
  artifactVariables(service: string): Record<string, string> {
    const file = join(this.workDir, 'artifacts', `${service}.env`);
    if (!existsSync(file)) return {};
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line) => /^([A-Z_a-z]+)='(.*)'$/.exec(line.trim()))
        .filter((match): match is RegExpExecArray => match !== null)
        .map((match) => [match[1], match[2]]),
    );
  }

  /**
   * The services of the environment: the folders under its services folder.
   * @returns Service names.
   */
  services(): string[] {
    return readdirSync(
      join(
        this.root,
        EmulatorDeploy.ENVIRONMENTS,
        this.environment,
        'services',
      ),
    ).sort();
  }

  /**
   * Builds and publishes every service once with `publish-service.sh` and merges the artifact manifest. The builds
   * run without the proxy of the full profile, as on a CI runner: the container engine hands the proxy variables to
   * the build containers, where the host address of the proxy is not reachable.
   * @param outputs ARTIFACTS_BUCKET and ECR_PREFIX of the global stack.
   * @returns The path of the manifest.
   */
  publish(outputs: Record<string, string>): string {
    const commit = this.must('git', ['rev-parse', 'HEAD']).stdout.trim();
    rmSync(join(this.workDir, 'artifacts', 'entries'), {
      recursive: true,
      force: true,
    });
    for (const service of this.services()) {
      this.script('publish-service.sh', [service], {
        ...outputs,
        ...EmulatorDeploy.NO_PROXY,
        GIT_SHA: commit,
      });
    }
    const manifest = join(this.workDir, 'artifact-manifest.json');
    const merged = this.must('node', [
      join(this.root, EmulatorDeploy.SCRIPTS, 'artifact-manifest-cli.ts'),
      'merge',
      commit,
      join(this.workDir, 'artifacts', 'entries'),
    ]);
    mkdirSync(this.workDir, { recursive: true });
    writeFileSync(manifest, merged.stdout);
    return manifest;
  }

  /**
   * Destroys every stack of the environment that has a state: each service, then the shared stacks in reverse. A
   * service stack gets the artifacts its deploy pinned, because its plan needs them even to destroy.
   */
  destroyAll() {
    const plans = join(this.workDir, 'plans');
    mkdirSync(plans, { recursive: true });
    const variables = { AUTO_APPROVE: '1', PLAN_DIR: plans };
    for (const service of this.services()) {
      this.script('deploy-aws.sh', ['destroy', 'service', service], {
        ...variables,
        ...this.artifactVariables(service),
      });
      this.script(
        'deploy-aws.sh',
        ['destroy', 'service-base', service],
        variables,
      );
    }
    for (const stack of [...EmulatorDeploy.SHARED_STACKS].reverse()) {
      this.script('deploy-aws.sh', ['destroy', stack], variables);
    }
  }
}
