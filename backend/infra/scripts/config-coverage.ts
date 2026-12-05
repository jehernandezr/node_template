import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { CommandRunner } from './command-runner.ts';
import {
  EnvironmentMocks,
  type ServiceBaseOutputs,
} from './environment-mocks.ts';
import { TfvarsValues } from './tfvars-values.ts';
import { KnownGaps } from './known-gaps.ts';

/** Where a variable of a component's planned environment comes from. */
export const ConfigSource = Object.freeze({
  serviceBase: 'service-base',
  serviceBaseSecret: 'service-base secret',
  service: 'service',
  lambdaRuntime: 'Lambda runtime',
  schemaDefault: 'schema default',
});

/** Whether a variable must have a value for the process to start, as config-requirements.json writes it. */
export const ConfigRequirement = Object.freeze({
  required: 'required',
  optional: 'optional',
});

const RUNTIME = Object.freeze({ fargate: 'fargate', lambda: 'lambda' });
const LAMBDA_RUNTIME_VARIABLES = Object.freeze(['AWS_REGION']);
const ONE_OFF_TASKS = Object.freeze({
  'one-off': 'one_off_task',
  migrate: 'migrate_task',
});
const STACK = Object.freeze({
  serviceBase: 'service-base',
  service: 'service',
});
const MOCKED_STATES: Readonly<Record<string, string[]>> = Object.freeze({
  [STACK.serviceBase]: [
    'network',
    'platform',
    'data',
    'messaging',
    'service',
    'service_base',
  ],
  [STACK.service]: ['network', 'platform', 'messaging', 'service_base'],
});
const ENVIRONMENT_TESTS = join('tests', 'environment');
const GENERATED_TESTS = join('tests', '.config-coverage-generated');
const TEST_PLAN = 'test_plan';
const SERVICE_OUTPUT = Object.freeze({
  environmentNames: 'component_environment_names',
  secretNames: 'component_secret_names',
});

/** One planned output of a JSON plan: its known value and the flags of what it learns at apply. */
type OutputChange = { after?: unknown; after_unknown?: unknown };

/** One JSON line of `terraform test -json`. */
type TestMessage = {
  type?: string;
  '@level'?: string;
  '@message'?: string;
  [TEST_PLAN]?: { output_changes?: Record<string, OutputChange> };
};

/** The content of config-requirements.json: each service's variables with their ConfigRequirement. */
type ConfigRequirements = { services?: Record<string, Record<string, string>> };

/** One row of the configuration runbook. */
type DocumentRow = {
  name: string;
  source: string;
  components: Set<string>;
  environments: Set<string>;
};

/**
 * The planned outputs of one Terraform plan, read from `output_changes`: a value the plan already knows is in
 * `after`, one it learns at apply is flagged in `after_unknown`.
 */
export class PlanOutputs {
  #changes: Record<string, OutputChange>;

  /**
   * @param changes The `output_changes` of a JSON plan.
   */
  constructor(changes: Record<string, OutputChange>) {
    this.#changes = changes;
  }

  /**
   * The keys of a map nested in an output, known or not.
   * @param output Output name.
   * @param path Keys from the output down to the map.
   * @returns The keys, sorted.
   * @throws {Error} When the output is missing or the plan does not know which keys the map has.
   */
  keysOf(output: string, path: string[] = []): string[] {
    const change = this.#changes[output];
    if (change === undefined) {
      throw new Error(`the plan has no output ${output}`);
    }
    const at = (value: unknown): unknown =>
      path.reduce(PlanOutputs.#child, value);
    const after = at(change.after);
    const unknown = at(change.after_unknown);
    if (unknown === true) {
      throw new Error(
        `the plan does not know the keys of ${[output, ...path].join('.')}`,
      );
    }
    return [
      ...new Set([
        ...Object.keys(after ?? {}),
        ...Object.keys(unknown ?? {}).filter(
          (key) => (unknown as Record<string, unknown>)[key] !== false,
        ),
      ]),
    ].sort();
  }

  /**
   * The known value at a path of an output.
   * @param output Output name.
   * @param path Keys from the output down to the value.
   * @returns The value, or undefined when it is unknown or absent.
   */
  valueOf(output: string, path: string[] = []): unknown {
    return path.reduce(PlanOutputs.#child, this.#changes[output]?.after);
  }

  static #child(node: unknown, key: string): unknown {
    return node !== null && typeof node === 'object'
      ? (node as Record<string, unknown>)[key]
      : undefined;
  }
}

/**
 * Plans the environment test of a service stack with the real values of one environment and mocked providers, as
 * tf-validate.ts does, and returns the planned outputs. A run with a known gap is planned with the platform pieces
 * it lacks mocked as present, so its configuration is still checked.
 */
export class TerraformTestPlanner {
  #terraformRoot: string;
  #terraform: string;
  #runner: Pick<CommandRunner, 'run'>;
  #initialized = new Set<string>();

  /**
   * @param terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param terraform Terraform executable.
   * @param runner Runs a command and returns its status and output (CommandRunner).
   */
  constructor(
    terraformRoot: string,
    terraform: string,
    runner: Pick<CommandRunner, 'run'>,
  ) {
    this.#terraformRoot = terraformRoot;
    this.#terraform = terraform;
    this.#runner = runner;
  }

  /**
   * Plans one stack of one service in one environment.
   * @param stack service-base or service.
   * @param environment Environment folder.
   * @param service Service folder.
   * @returns The planned outputs.
   * @throws {Error} When the plan fails or the test prints no plan.
   */
  plan(stack: string, environment: string, service: string): PlanOutputs {
    const dir = join(this.#terraformRoot, 'stacks', stack);
    const values = join(
      this.#terraformRoot,
      'environments',
      environment,
      'services',
      service,
      ...(stack === STACK.serviceBase ? ['base'] : []),
    );
    const label = `environments/${environment}/services/${service}${stack === STACK.serviceBase ? '/base' : ''}`;
    this.#init(dir);
    this.#writeTests(dir, environment, service, label, stack);
    try {
      const result = this.#runner.run(this.#terraform, [
        `-chdir=${dir}`,
        'test',
        '-json',
        '-verbose',
        `-test-directory=${GENERATED_TESTS}`,
        `-var-file=${join(this.#terraformRoot, 'environments', environment, 'common.tfvars')}`,
        `-var-file=${join(values, 'terraform.tfvars')}`,
      ]);
      const messages = result.stdout
        .split('\n')
        .filter((line) => line.startsWith('{'))
        .map((line): TestMessage => JSON.parse(line));
      const plan = messages.find((message) => message.type === TEST_PLAN);
      if (result.status !== 0 || plan === undefined) {
        const errors = messages
          .filter((message) => message['@level'] === 'error')
          .map((message) => message['@message']);
        throw new Error(
          `${label} (${stack}) did not plan: ${[...errors, result.stderr.trim()].filter(Boolean).join('; ')}`,
        );
      }
      return new PlanOutputs(plan[TEST_PLAN]!.output_changes ?? {});
    } finally {
      rmSync(join(dir, GENERATED_TESTS), { recursive: true, force: true });
    }
  }

  #init(dir: string): void {
    if (this.#initialized.has(dir)) return;
    const result = this.#runner.run(this.#terraform, [
      `-chdir=${dir}`,
      'init',
      '-backend=false',
      '-input=false',
    ]);
    if (result.status !== 0) {
      throw new Error(`terraform init failed in ${dir}: ${result.stderr}`);
    }
    this.#initialized.add(dir);
  }

  #writeTests(
    dir: string,
    environment: string,
    service: string,
    label: string,
    stack: string,
  ): void {
    const overrides = new EnvironmentMocks(
      this.#terraformRoot,
      environment,
      service,
      KnownGaps.of(label)?.missing ?? [],
      new TfvarsValues(this.#terraform),
    ).overrides(MOCKED_STATES[stack]);
    rmSync(join(dir, GENERATED_TESTS), { recursive: true, force: true });
    mkdirSync(join(dir, GENERATED_TESTS), { recursive: true });
    for (const file of readdirSync(join(dir, ENVIRONMENT_TESTS))) {
      if (!file.endsWith('.tftest.hcl')) continue;
      writeFileSync(
        join(dir, GENERATED_TESTS, file),
        `${overrides}\n${readFileSync(join(dir, ENVIRONMENT_TESTS, file), 'utf8')}`,
      );
    }
  }
}

/**
 * The environment each component of one service starts with in one environment, from the planned service-base and
 * service stacks: every variable with the source that sets it. The service stack reads service-base through a mocked
 * remote state, so only what it adds on top of those mocks counts as its own, and the service-base variables and
 * secrets count for a component only when it receives every mocked one.
 */
export class PlannedConfiguration {
  #base: PlanOutputs;
  #service: PlanOutputs;
  #mockedBase: ServiceBaseOutputs;

  /**
   * @param base Planned outputs of the service-base stack.
   * @param service Planned outputs of the service stack.
   * @param mockedBase The service-base outputs the service stack was planned with (EnvironmentMocks.serviceBase()).
   */
  constructor(
    base: PlanOutputs,
    service: PlanOutputs,
    mockedBase: ServiceBaseOutputs,
  ) {
    this.#base = base;
    this.#service = service;
    this.#mockedBase = mockedBase;
  }

  /**
   * The variables of each component: the runtime ones of the service stack and the one-off and migrate tasks.
   * @returns Component key to variable name to ConfigSource, both sorted.
   * @throws {Error} When the plan does not know the variables or secrets of a component, or a component does not
   * receive a mocked service-base variable or secret.
   */
  components(): Map<string, Map<string, string>> {
    const secrets = this.#base.keysOf('fargate_secrets');
    const components = new Map<string, Map<string, string>>();
    for (const key of this.#service.keysOf(SERVICE_OUTPUT.environmentNames)) {
      components.set(key, this.#runtimeComponent(key, secrets));
    }
    for (const [key, output] of Object.entries(ONE_OFF_TASKS)) {
      components.set(
        key,
        PlannedConfiguration.#sorted([
          ...this.#base
            .keysOf(output, ['environment'])
            .map((name) => [name, ConfigSource.serviceBase] as const),
          ...this.#base
            .keysOf(output, ['secrets'])
            .map((name) => [name, ConfigSource.serviceBaseSecret] as const),
        ]),
      );
    }
    return new Map(
      [...components.entries()].sort(([a], [b]) => a.localeCompare(b)),
    );
  }

  #runtimeComponent(key: string, secrets: string[]): Map<string, string> {
    const runtime = this.#base.valueOf('components', [key, 'runtime']);
    const lambda = runtime === RUNTIME.lambda;
    const environment = lambda ? 'lambda_environment' : 'fargate_environment';
    const mocked = new Set([
      ...Object.keys(this.#mockedBase[environment]),
      ...Object.keys(this.#mockedBase.components[key]?.environment ?? {}),
    ]);
    const names = this.#knownNames(SERVICE_OUTPUT.environmentNames, key);
    PlannedConfiguration.#requireForwarded(key, 'variables', mocked, names);
    PlannedConfiguration.#requireForwarded(
      key,
      'secrets',
      new Set(Object.keys(this.#mockedBase.fargate_secrets)),
      this.#knownNames(SERVICE_OUTPUT.secretNames, key),
    );
    return PlannedConfiguration.#sorted([
      ...(lambda ? LAMBDA_RUNTIME_VARIABLES : []).map(
        (name) => [name, ConfigSource.lambdaRuntime] as const,
      ),
      ...names
        .filter((name) => !mocked.has(name))
        .map((name) => [name, ConfigSource.service] as const),
      ...this.#base
        .keysOf(environment)
        .map((name) => [name, ConfigSource.serviceBase] as const),
      ...this.#base
        .keysOf('components', [key, 'environment'])
        .map((name) => [name, ConfigSource.serviceBase] as const),
      ...secrets.map((name) => [name, ConfigSource.serviceBaseSecret] as const),
    ]);
  }

  #knownNames(output: string, key: string): string[] {
    const names = this.#service.valueOf(output, [key]);
    if (!Array.isArray(names)) {
      throw new Error(`the plan does not know ${output} of ${key}`);
    }
    return names;
  }

  static #requireForwarded(
    key: string,
    kind: string,
    mocked: Set<string>,
    names: string[],
  ): void {
    const missing = [...mocked].filter((name) => !names.includes(name)).sort();
    if (missing.length > 0) {
      throw new Error(
        `${key} does not receive the service-base ${kind} ${missing.join(', ')}: the service stack must pass every one to its components`,
      );
    }
  }

  static #sorted(entries: (readonly [string, string])[]): Map<string, string> {
    return new Map(
      [...new Map(entries).entries()].sort(([a], [b]) => a.localeCompare(b)),
    );
  }
}

/** The required variables of a service that one of its planned components leaves without a source. */
export class ConfigCoverage {
  #requirements: ConfigRequirements;

  /**
   * @param requirements The content of config-requirements.json.
   */
  constructor(requirements: ConfigRequirements) {
    this.#requirements = requirements;
  }

  /**
   * The variables of a service, with whether each is required.
   * @param service Service folder.
   * @returns Variable name to ConfigRequirement.
   * @throws {Error} When config-requirements.json has no entry for the service.
   */
  variablesOf(service: string): Record<string, string> {
    const variables = this.#requirements.services?.[service];
    if (variables === undefined) {
      throw new Error(
        `${service} has no entry in config-requirements.json: run pnpm nx run contracts-export:export`,
      );
    }
    return variables;
  }

  /**
   * Checks every component of one service in one environment.
   * @param environment Environment folder.
   * @param service Service folder.
   * @param components Variables of each component (PlannedConfiguration.components()).
   * @returns One failure per required variable a component starts without.
   */
  check(
    environment: string,
    service: string,
    components: Map<string, Map<string, string>>,
  ): string[] {
    const required = Object.entries(this.variablesOf(service))
      .filter(([, requirement]) => requirement === ConfigRequirement.required)
      .map(([name]) => name);
    return [...components.entries()].flatMap(([component, variables]) =>
      required
        .filter((name) => !variables.has(name))
        .map(
          (name) =>
            `${environment}/${service}/${component}: ${name} is required by the configuration schema and has no source`,
        ),
    );
  }
}

/** The runbook that lists, per service, each variable with its source and the environments where it is set. */
export class ConfigurationDocument {
  static #HEADER = [
    '# Configuration',
    '',
    'Each variable a deployed service reads, with the source that sets it and the environments where it does. `config-coverage-cli.ts` writes this file from the planned `service-base` and `service` stacks of every environment and from `backend/infra/terraform/config-requirements.json`, which `contracts-export` builds from the configuration schema of each service and the sections every deployed service validates. Do not edit it by hand: change the tfvars or the schema, then run `node backend/infra/scripts/config-coverage-cli.ts --write` from the repository root. CI fails when a required variable has no source or when this file is out of date.',
    '',
    'Sources: `service-base` is the shared environment of the service or the environment of one component; `service-base secret` is a Secrets Manager secret, delivered through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda; `service` is what the runtime modules of the `service` stack add; `Lambda runtime` is set by Lambda itself; `schema default` is never set, so the schema default or its absence applies. Components are `all` when every component of the service gets the variable from that source.',
  ];

  /**
   * Writes one table per service, its variables sorted, from what every environment planned.
   * @param coverage Requirements of each service.
   * @param planned Service to environment to component to variable to source.
   * @returns The Markdown text, ending in a newline.
   */
  render(
    coverage: ConfigCoverage,
    planned: Map<string, Map<string, Map<string, Map<string, string>>>>,
  ): string {
    const sections = [...planned.keys()]
      .sort()
      .flatMap((service) =>
        this.#section(
          service,
          coverage.variablesOf(service),
          planned.get(service)!,
        ),
      );
    return `${[...ConfigurationDocument.#HEADER, ...sections].join('\n')}\n`;
  }

  #section(
    service: string,
    variables: Record<string, string>,
    environments: Map<string, Map<string, Map<string, string>>>,
  ): string[] {
    const allComponents = new Set(
      [...environments.values()].flatMap((components) => [
        ...components.keys(),
      ]),
    );
    const rows = new Map<string, DocumentRow>();
    for (const [environment, components] of environments) {
      for (const [component, sources] of components) {
        for (const [name, source] of sources) {
          const key = `${name}\u0000${source}`;
          const row = rows.get(key) ?? {
            name,
            source,
            components: new Set(),
            environments: new Set(),
          };
          row.components.add(component);
          row.environments.add(environment);
          rows.set(key, row);
        }
      }
    }
    const planned = new Set([...rows.values()].map((row) => row.name));
    for (const name of Object.keys(variables)) {
      if (!planned.has(name)) {
        rows.set(`${name}\u0000${ConfigSource.schemaDefault}`, {
          name,
          source: ConfigSource.schemaDefault,
          components: new Set(),
          environments: new Set(),
        });
      }
    }
    const order = [...environments.keys()];
    const lines = [...rows.values()]
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name) || a.source.localeCompare(b.source),
      )
      .map((row) => {
        const components =
          row.components.size === 0
            ? '-'
            : row.components.size === allComponents.size
              ? 'all'
              : [...row.components].sort().join(', ');
        const where =
          row.environments.size === 0
            ? '-'
            : order.filter((env) => row.environments.has(env)).join(', ');
        return `| \`${row.name}\` | ${variables[row.name] ?? '-'} | ${row.source} | ${components} | ${where} |`;
      });
    return [
      '',
      `## ${service}`,
      '',
      '| Variable | Requirement | Source | Components | Environments |',
      '| --- | --- | --- | --- | --- |',
      ...lines,
    ];
  }
}

/**
 * Plans every service of every environment that has services, checks that each component starts with every
 * variable its configuration requires, and renders the configuration runbook.
 */
export class ConfigCoverageRun {
  #terraformRoot: string;
  #planner: Pick<TerraformTestPlanner, 'plan'>;
  #coverage: ConfigCoverage;
  #log: (line: string) => void;

  /**
   * @param terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param planner Plans one stack of one service in one environment (TerraformTestPlanner).
   * @param coverage Requirements of each service.
   * @param log Progress output.
   */
  constructor(
    terraformRoot: string,
    planner: Pick<TerraformTestPlanner, 'plan'>,
    coverage: ConfigCoverage,
    log: (line: string) => void,
  ) {
    this.#terraformRoot = terraformRoot;
    this.#planner = planner;
    this.#coverage = coverage;
    this.#log = log;
  }

  /**
   * The environments that deploy services, in the order deploys promote through them.
   * @returns Environment folders that have a services folder.
   */
  environments(): string[] {
    const root = join(this.#terraformRoot, 'environments');
    const promotion = ['dev', 'staging', 'prod'];
    return readdirSync(root)
      .filter((env) => existsSync(join(root, env, 'services')))
      .sort(
        (a, b) =>
          (promotion.indexOf(a) + 1 || promotion.length + 1) -
            (promotion.indexOf(b) + 1 || promotion.length + 1) ||
          a.localeCompare(b),
      );
  }

  /**
   * Plans and checks every service of every environment.
   * @returns The coverage failures and the runbook text.
   */
  run(): { failures: string[]; document: string } {
    const failures: string[] = [];
    const planned = new Map<
      string,
      Map<string, Map<string, Map<string, string>>>
    >();
    for (const environment of this.environments()) {
      const servicesDir = join(
        this.#terraformRoot,
        'environments',
        environment,
        'services',
      );
      const services = readdirSync(servicesDir)
        .filter((name) => statSync(join(servicesDir, name)).isDirectory())
        .sort();
      for (const service of services) {
        this.#log(`config-coverage ${environment}/${service}`);
        try {
          const components = new PlannedConfiguration(
            this.#planner.plan(STACK.serviceBase, environment, service),
            this.#planner.plan(STACK.service, environment, service),
            new EnvironmentMocks(
              this.#terraformRoot,
              environment,
              service,
            ).serviceBase(),
          ).components();
          failures.push(
            ...this.#coverage.check(environment, service, components),
          );
          if (!planned.has(service)) planned.set(service, new Map());
          planned.get(service)!.set(environment, components);
        } catch (error) {
          failures.push(
            `${environment}/${service}: ${(error as Error).message}`,
          );
        }
      }
    }
    return {
      failures,
      document: new ConfigurationDocument().render(this.#coverage, planned),
    };
  }
}
