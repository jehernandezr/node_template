import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EnvironmentMocks } from './environment-mocks.ts';
import { GeneratedServiceWorkspace } from './generated-service-workspace.ts';
import { KnownGaps, type KnownGap } from './known-gaps.ts';
import { TfvarsValues } from './tfvars-values.ts';

/**
 * Validates the Terraform without touching AWS or the backends: init -backend=false, validate and terraform test (mocked providers) in each stack, each module with tests and each example; then it plans every stack of every environment with its real values (common.tfvars and the stack's terraform.tfvars; each service has its service-base values in services/<service>/base and its service values in services/<service>) through the stack's tests/environment, also with mocked providers; a stack without tests/environment fails, so a new stack cannot skip it. For the stacks in ENVIRONMENT_MOCKS, the remote states they read are mocked with EnvironmentMocks from the same environment's tfvars and topology.json. It also plans both service stacks of a two-word service as the service generator renders it (GENERATED_SERVICE, kept equal to the templates by the generator tests), in a GeneratedServiceWorkspace. A run in KnownGaps must fail with exactly its listed errors until the cycle named there closes the gap, and fails the validation once it passes. It also checks that variables_common.tf is identical in all stacks and that each environment points to stacks that exist. Usage, from the repository root: node backend/infra/scripts/tf-validate.ts.
 */
const terraformRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'terraform',
);
const terraform = process.env.TERRAFORM_BIN ?? 'terraform';
const failures: string[] = [];

function subdirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => statSync(join(dir, name)).isDirectory())
    .sort();
}

function run(dir: string, args: string[]): boolean {
  const result = spawnSync(terraform, [`-chdir=${dir}`, ...args], {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status === 0;
}

function runCaptured(
  dir: string,
  args: string[],
): { ok: boolean; output: string } {
  const result = spawnSync(terraform, [`-chdir=${dir}`, ...args], {
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  const output = `${result.stdout}${result.stderr}`;
  process.stdout.write(output);
  return { ok: result.status === 0, output };
}

const ENVIRONMENT_TESTS = join('tests', 'environment');
const GENERATED_SERVICE = join(
  dirname(fileURLToPath(import.meta.url)),
  '__tests__',
  'utils',
  'fixtures',
  'generated-service',
  'order-history',
);
const GENERATED_TESTS = join('tests', '.environment-generated');

/**
 * Remote states that each stack's environment test reads from EnvironmentMocks instead of fixed values.
 */
const ENVIRONMENT_MOCKS: Readonly<Record<string, string[]>> = Object.freeze({
  'service-base': [
    'network',
    'platform',
    'data',
    'messaging',
    'service',
    'service_base',
    'service_states',
  ],
  service: ['network', 'platform', 'messaging', 'service_base'],
});

/**
 * Whether a module needs provider aliases from its caller. `terraform validate` cannot configure them on the module
 * alone; its `terraform test`, with a mock provider per alias, validates it instead.
 */
function needsAliasedProviders(dir: string): boolean {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.tf'))
    .some((name) =>
      readFileSync(join(dir, name), 'utf8').includes('configuration_aliases'),
    );
}

function check(dir: string, withTests: boolean): void {
  const label = relative(terraformRoot, dir);
  console.log(`::group::terraform validate ${label}`);
  const tested = withTests && existsSync(join(dir, 'tests'));
  const ok =
    run(dir, ['init', '-backend=false', '-input=false']) &&
    ((tested && needsAliasedProviders(dir)) || run(dir, ['validate'])) &&
    (!tested || run(dir, ['test']));
  console.log('::endgroup::');
  if (!ok) failures.push(label);
}

const stacksDir = join(terraformRoot, 'stacks');
const stacks = subdirs(stacksDir);

/**
 * Every stack links the one variables_common.tf of the stacks folder.
 */
for (const stack of stacks) {
  const file = join(stacksDir, stack, 'variables_common.tf');
  if (
    !existsSync(file) ||
    !lstatSync(file).isSymbolicLink() ||
    readlinkSync(file) !== join('..', 'variables_common.tf')
  ) {
    failures.push(
      `stacks/${stack}/variables_common.tf must be a link to ../variables_common.tf`,
    );
  }
}

/**
 * Each environment has its common.tfvars, uses existing stacks and has its backend.tfvars and its terraform.tfvars.
 */
const environmentsDir = join(terraformRoot, 'environments');
const environmentRuns = [];
for (const env of subdirs(environmentsDir)) {
  const common = join(environmentsDir, env, 'common.tfvars');
  if (!existsSync(common)) {
    failures.push(`environments/${env}/common.tfvars does not exist`);
  }
  for (const stack of subdirs(join(environmentsDir, env))) {
    const dirs =
      stack === 'services'
        ? subdirs(join(environmentsDir, env, stack)).flatMap((svc) => [
            { dir: join(stack, svc, 'base'), stack: 'service-base', svc },
            { dir: join(stack, svc), stack: 'service', svc },
          ])
        : [{ dir: stack, stack, svc: undefined }];
    for (const expected of new Set(dirs.map((d) => d.stack))) {
      if (!stacks.includes(expected))
        failures.push(
          `environments/${env}/${stack}: stacks/${expected} does not exist`,
        );
    }
    for (const { dir: d, stack: expected, svc } of dirs) {
      for (const file of ['backend.tfvars', 'terraform.tfvars']) {
        if (!existsSync(join(environmentsDir, env, d, file))) {
          failures.push(`environments/${env}/${d}/${file} does not exist`);
        }
      }
      environmentRuns.push({
        stack: expected,
        environment: env,
        service: svc,
        label: `environments/${env}/${d}`,
        varFiles: [common, join(environmentsDir, env, d, 'terraform.tfvars')],
      });
    }
  }
}

for (const stack of stacks) check(join(stacksDir, stack), true);
for (const module of subdirs(join(terraformRoot, 'modules'))) {
  const dir = join(terraformRoot, 'modules', module);
  if (existsSync(join(dir, 'tests'))) check(dir, true);
}
for (const example of subdirs(join(terraformRoot, 'examples'))) {
  check(join(terraformRoot, 'examples', example), false);
}

function environmentTestDirectory(
  root: string,
  dir: string,
  stack: string,
  environment: string,
  service: string | undefined,
): string {
  const mocked = ENVIRONMENT_MOCKS[stack];
  if (mocked === undefined) return ENVIRONMENT_TESTS;
  const overrides = new EnvironmentMocks(
    root,
    environment,
    service,
    [],
    new TfvarsValues(terraform),
  ).overrides(mocked);
  rmSync(join(dir, GENERATED_TESTS), { recursive: true, force: true });
  mkdirSync(join(dir, GENERATED_TESTS), { recursive: true });
  for (const file of readdirSync(join(dir, ENVIRONMENT_TESTS))) {
    if (!file.endsWith('.tftest.hcl')) continue;
    writeFileSync(
      join(dir, GENERATED_TESTS, file),
      `${overrides}\n${readFileSync(join(dir, ENVIRONMENT_TESTS, file), 'utf8')}`,
    );
  }
  return GENERATED_TESTS;
}

function checkKnownGap(
  label: string,
  gap: KnownGap,
  { ok, output }: { ok: boolean; output: string },
): void {
  if (ok) {
    failures.push(
      `${label} passes: remove it from KnownGaps (${gap.cycle} closed it)`,
    );
    return;
  }
  const errors = output.match(/^Error: /gm)?.length ?? 0;
  const missing = gap.errors.filter((error) => !output.includes(error));
  if (missing.length > 0 || errors !== gap.errors.length) {
    failures.push(
      `${label} with its real values: expected only the ${gap.cycle} gap (${gap.errors.join(' ')})`,
    );
    return;
  }
  console.log(`Known gap until ${gap.cycle}: ${label}`);
}

for (const {
  stack,
  environment,
  service,
  label,
  varFiles,
} of environmentRuns) {
  const dir = join(stacksDir, stack);
  if (!stacks.includes(stack)) continue;
  if (!existsSync(join(dir, ENVIRONMENT_TESTS))) {
    failures.push(`stacks/${stack}/${ENVIRONMENT_TESTS} does not exist`);
    continue;
  }
  console.log(`::group::terraform test ${label}`);
  const testDirectory = environmentTestDirectory(
    terraformRoot,
    dir,
    stack,
    environment,
    service,
  );
  try {
    const result = runCaptured(dir, [
      'test',
      '-no-color',
      `-test-directory=${testDirectory}`,
      ...varFiles.map((file) => `-var-file=${file}`),
    ]);
    const gap = KnownGaps.of(label);
    if (gap !== undefined) checkKnownGap(label, gap, result);
    else if (!result.ok) failures.push(`${label} with its real values`);
  } finally {
    if (testDirectory === GENERATED_TESTS) {
      rmSync(join(dir, GENERATED_TESTS), { recursive: true, force: true });
    }
    console.log('::endgroup::');
  }
}

function checkGeneratedService(): void {
  const workspace = new GeneratedServiceWorkspace(
    terraformRoot,
    GENERATED_SERVICE,
  );
  const root = workspace.create();
  const { environment, service } = workspace;
  const values = join(root, 'environments', environment, 'services', service);
  try {
    for (const [stack, valuesDir] of [
      ['service-base', join(values, 'base')],
      ['service', values],
    ]) {
      const dir = join(root, 'stacks', stack);
      const label = `generated service ${service}: ${stack}`;
      console.log(`::group::terraform test ${label}`);
      const testDirectory = environmentTestDirectory(
        root,
        dir,
        stack,
        environment,
        service,
      );
      const planned =
        run(dir, ['init', '-backend=false', '-input=false']) &&
        runCaptured(dir, [
          'test',
          '-no-color',
          `-test-directory=${testDirectory}`,
          `-var-file=${join(root, 'environments', environment, 'common.tfvars')}`,
          `-var-file=${join(valuesDir, 'terraform.tfvars')}`,
        ]).ok;
      console.log('::endgroup::');
      if (!planned) failures.push(label);
    }
  } finally {
    workspace.remove();
  }
}

checkGeneratedService();

if (failures.length > 0) {
  console.error(`\nFailures:\n${failures.map((f) => `- ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('\nTerraform is valid.');
