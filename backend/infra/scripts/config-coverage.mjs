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
import { EnvironmentMocks } from './environment-mocks.mjs';
import { TfvarsValues } from './tfvars-values.mjs';
import { KnownGaps } from './known-gaps.mjs';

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
const MOCKED_STATES = Object.freeze({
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

/**
 * The planned outputs of one Terraform plan, read from `output_changes`: a value the plan already knows is in
 * `after`, one it learns at apply is flagged in `after_unknown`.
 */
export class PlanOutputs {
  #changes;

  /**
   * @param {object} changes The `output_changes` of a JSON plan.
   */
  constructor(changes) {
    this.#changes = changes;
  }

  /**
   * The keys of a map nested in an output, known or not.
   * @param {string} output Output name.
   * @param {string[]} [path] Keys from the output down to the map.
   * @returns {string[]} The keys, sorted.
   * @throws {Error} When the output is missing or the plan does not know which keys the map has.
   */
  keysOf(output, path = []) {
    const change = this.#changes[output];
    if (change === undefined) {
      throw new Error(`the plan has no output ${output}`);
    }
    const at = (value) =>
      path.reduce(
        (node, key) =>
          node !== null && typeof node === 'object' ? node[key] : undefined,
        value,
      );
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
        ...Object.keys(unknown ?? {}).filter((key) => unknown[key] !== false),
      ]),
    ].sort();
  }

  /**
   * The known value at a path of an output.
   * @param {string} output Output name.
   * @param {string[]} [path] Keys from the output down to the value.
   * @returns {unknown} The value, or undefined when it is unknown or absent.
   */
  valueOf(output, path = []) {
    return path.reduce(
      (node, key) =>
        node !== null && typeof node === 'object' ? node[key] : undefined,
      this.#changes[output]?.after,
    );
  }
}

/**
 * Plans the environment test of a service stack with the real values of one environment and mocked providers, as
 * tf-validate.mjs does, and returns the planned outputs. A run with a known gap is planned with the platform pieces
 * it lacks mocked as present, so its configuration is still checked.
 */
export class TerraformTestPlanner {
  #terraformRoot;
  #terraform;
  #runner;
  #initialized = new Set();

  /**
   * @param {string} terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param {string} terraform Terraform executable.
   * @param {{ run: Function }} runner Runs a command and returns its status and output (CommandRunner).
   */
  constructor(terraformRoot, terraform, runner) {
    this.#terraformRoot = terraformRoot;
    this.#terraform = terraform;
    this.#runner = runner;
  }

  /**
   * Plans one stack of one service in one environment.
   * @param {string} stack service-base or service.
   * @param {string} environment Environment folder.
   * @param {string} service Service folder.
   * @returns {PlanOutputs} The planned outputs.
   * @throws {Error} When the plan fails or the test prints no plan.
   */
  plan(stack, environment, service) {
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
        .map((line) => JSON.parse(line));
      const plan = messages.find((message) => message.type === TEST_PLAN);
      if (result.status !== 0 || plan === undefined) {
        const errors = messages
          .filter((message) => message['@level'] === 'error')
          .map((message) => message['@message']);
        throw new Error(
          `${label} (${stack}) did not plan: ${[...errors, result.stderr.trim()].filter(Boolean).join('; ')}`,
        );
      }
      return new PlanOutputs(plan[TEST_PLAN].output_changes ?? {});
    } finally {
      rmSync(join(dir, GENERATED_TESTS), { recursive: true, force: true });
    }
  }

  #init(dir) {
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

  #writeTests(dir, environment, service, label, stack) {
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
  #base;
  #service;
  #mockedBase;

  /**
   * @param {PlanOutputs} base Planned outputs of the service-base stack.
   * @param {PlanOutputs} service Planned outputs of the service stack.
   * @param {object} mockedBase The service-base outputs the service stack was planned with (EnvironmentMocks.serviceBase()).
   */
  constructor(base, service, mockedBase) {
    this.#base = base;
    this.#service = service;
    this.#mockedBase = mockedBase;
  }

  /**
   * The variables of each component: the runtime ones of the service stack and the one-off and migrate tasks.
   * @returns {Map<string, Map<string, string>>} Component key to variable name to ConfigSource, both sorted.
   * @throws {Error} When the plan does not know the variables or secrets of a component, or a component does not
   * receive a mocked service-base variable or secret.
   */
  components() {
    const secrets = this.#base.keysOf('fargate_secrets');
    const components = new Map();
    for (const key of this.#service.keysOf(SERVICE_OUTPUT.environmentNames)) {
      components.set(key, this.#runtimeComponent(key, secrets));
    }
    for (const [key, output] of Object.entries(ONE_OFF_TASKS)) {
      components.set(
        key,
        PlannedConfiguration.#sorted([
          ...this.#base
            .keysOf(output, ['environment'])
            .map((name) => [name, ConfigSource.serviceBase]),
          ...this.#base
            .keysOf(output, ['secrets'])
            .map((name) => [name, ConfigSource.serviceBaseSecret]),
        ]),
      );
    }
    return new Map(
      [...components.entries()].sort(([a], [b]) => a.localeCompare(b)),
    );
  }

  #runtimeComponent(key, secrets) {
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
      ...(lambda ? LAMBDA_RUNTIME_VARIABLES : []).map((name) => [
        name,
        ConfigSource.lambdaRuntime,
      ]),
      ...names
        .filter((name) => !mocked.has(name))
        .map((name) => [name, ConfigSource.service]),
      ...this.#base
        .keysOf(environment)
        .map((name) => [name, ConfigSource.serviceBase]),
      ...this.#base
        .keysOf('components', [key, 'environment'])
        .map((name) => [name, ConfigSource.serviceBase]),
      ...secrets.map((name) => [name, ConfigSource.serviceBaseSecret]),
    ]);
  }

  #knownNames(output, key) {
    const names = this.#service.valueOf(output, [key]);
    if (!Array.isArray(names)) {
      throw new Error(`the plan does not know ${output} of ${key}`);
    }
    return names;
  }

  static #requireForwarded(key, kind, mocked, names) {
    const missing = [...mocked].filter((name) => !names.includes(name)).sort();
    if (missing.length > 0) {
      throw new Error(
        `${key} does not receive the service-base ${kind} ${missing.join(', ')}: the service stack must pass every one to its components`,
      );
    }
  }

  static #sorted(entries) {
    return new Map(
      [...new Map(entries).entries()].sort(([a], [b]) => a.localeCompare(b)),
    );
  }
}

/** The required variables of a service that one of its planned components leaves without a source. */
export class ConfigCoverage {
  #requirements;

  /**
   * @param {object} requirements The content of config-requirements.json.
   */
  constructor(requirements) {
    this.#requirements = requirements;
  }

  /**
   * The variables of a service, with whether each is required.
   * @param {string} service Service folder.
   * @returns {Record<string, string>} Variable name to ConfigRequirement.
   * @throws {Error} When config-requirements.json has no entry for the service.
   */
  variablesOf(service) {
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
   * @param {string} environment Environment folder.
   * @param {string} service Service folder.
   * @param {Map<string, Map<string, string>>} components Variables of each component (PlannedConfiguration.components()).
   * @returns {string[]} One failure per required variable a component starts without.
   */
  check(environment, service, components) {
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
    'Each variable a deployed service reads, with the source that sets it and the environments where it does. `config-coverage-cli.mjs` writes this file from the planned `service-base` and `service` stacks of every environment and from `backend/infra/terraform/config-requirements.json`, which `contracts-export` builds from the configuration schema of each service and the sections every deployed service validates. Do not edit it by hand: change the tfvars or the schema, then run `node backend/infra/scripts/config-coverage-cli.mjs --write` from the repository root. CI fails when a required variable has no source or when this file is out of date.',
    '',
    'Sources: `service-base` is the shared environment of the service or the environment of one component; `service-base secret` is a Secrets Manager secret, delivered through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda; `service` is what the runtime modules of the `service` stack add; `Lambda runtime` is set by Lambda itself; `schema default` is never set, so the schema default or its absence applies. Components are `all` when every component of the service gets the variable from that source.',
  ];

  /**
   * Writes one table per service, its variables sorted, from what every environment planned.
   * @param {ConfigCoverage} coverage Requirements of each service.
   * @param {Map<string, Map<string, Map<string, Map<string, string>>>>} planned Service to environment to component to variable to source.
   * @returns {string} The Markdown text, ending in a newline.
   */
  render(coverage, planned) {
    const sections = [...planned.keys()]
      .sort()
      .flatMap((service) =>
        this.#section(
          service,
          coverage.variablesOf(service),
          planned.get(service),
        ),
      );
    return `${[...ConfigurationDocument.#HEADER, ...sections].join('\n')}\n`;
  }

  #section(service, variables, environments) {
    const allComponents = new Set(
      [...environments.values()].flatMap((components) => [
        ...components.keys(),
      ]),
    );
    const rows = new Map();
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
  #terraformRoot;
  #planner;
  #coverage;
  #log;

  /**
   * @param {string} terraformRoot Root of the Terraform tree (backend/infra/terraform).
   * @param {{ plan: Function }} planner Plans one stack of one service in one environment (TerraformTestPlanner).
   * @param {ConfigCoverage} coverage Requirements of each service.
   * @param {(line: string) => void} log Progress output.
   */
  constructor(terraformRoot, planner, coverage, log) {
    this.#terraformRoot = terraformRoot;
    this.#planner = planner;
    this.#coverage = coverage;
    this.#log = log;
  }

  /**
   * The environments that deploy services, in the order deploys promote through them.
   * @returns {string[]} Environment folders that have a services folder.
   */
  environments() {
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
   * @returns {{ failures: string[], document: string }} The coverage failures and the runbook text.
   */
  run() {
    const failures = [];
    const planned = new Map();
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
          planned.get(service).set(environment, components);
        } catch (error) {
          failures.push(`${environment}/${service}: ${error.message}`);
        }
      }
    }
    return {
      failures,
      document: new ConfigurationDocument().render(this.#coverage, planned),
    };
  }
}
