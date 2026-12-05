import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import { CommandStubs } from './utils/command-stubs.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const WORKFLOWS_DIR = join(
  ScriptRunner.scriptsDir,
  '..',
  '..',
  '..',
  '.github',
  'workflows',
);
const PINNED = /^[^@\s]+@[0-9a-f]{40}$/;
const SERVICE_NAMES = [
  'identity',
  'tasks',
  'notifications',
  'reports',
  'billing',
];

/** One step of a workflow job, with the fields these tests read. */
type WorkflowStep = {
  id: string;
  name: string;
  uses: string;
  run: string;
  if: string;
  with: Record<string, string>;
  env: Record<string, string>;
};

/** One job of a workflow, with the fields these tests read. */
type WorkflowJob = {
  steps: WorkflowStep[];
  uses: string;
  if: string;
  env: Record<string, string>;
  environment: string;
  needs: string[];
  permissions: Record<string, string>;
  'runs-on': string;
};

/** The events that start a workflow, with the fields these tests read. */
type WorkflowEvents = {
  workflow_run: { workflows: string[]; branches: string[] };
  workflow_dispatch: { inputs: Record<string, unknown> };
  [event: string]: unknown;
};

/** One workflow file, parsed. */
class Workflow {
  document: {
    jobs?: Record<string, WorkflowJob>;
    on: WorkflowEvents;
    env: Record<string, string>;
  };
  text: string;
  file: string;

  constructor(file: string) {
    this.file = file;
    this.text = readFileSync(join(WORKFLOWS_DIR, file), 'utf8');
    this.document = parse(this.text);
  }

  static all(): Workflow[] {
    return readdirSync(WORKFLOWS_DIR)
      .filter((file) => /\.ya?ml$/.test(file))
      .sort()
      .map((file) => new Workflow(file));
  }

  get jobs(): Record<string, WorkflowJob> {
    return this.document.jobs ?? {};
  }

  steps(): WorkflowStep[] {
    return Object.values(this.jobs).flatMap((job) => job.steps ?? []);
  }

  job(name: string): WorkflowJob {
    const job = this.jobs[name];
    assert.ok(job, `${this.file} has no job ${name}`);
    return job;
  }

  roles(job: WorkflowJob): string[] {
    return (job.steps ?? [])
      .filter((step) =>
        step.uses?.startsWith('aws-actions/configure-aws-credentials@'),
      )
      .map((step) => step.with['role-to-assume']);
  }

  stepIndex(job: WorkflowJob, pattern: RegExp): number {
    const index = (job.steps ?? []).findIndex((step) =>
      pattern.test(`${step.name ?? ''} ${step.run ?? ''}`),
    );
    assert.notEqual(index, -1, `${this.file}: no step matches ${pattern}`);
    return index;
  }
}

const REPLACEMENTS = Object.keys(
  JSON.parse(
    readFileSync(
      join(ScriptRunner.scriptsDir, '..', 'emulator', 'runtime.json'),
      'utf8',
    ),
  ).pipeline,
);
const REAL_PATH_GUARD = /^require_real_path ([A-Z_ ]+)$/m;

const deploy = new Workflow('deploy.yml');
const planPr = new Workflow('plan-pr.yml');
const mobileRelease = new Workflow('mobile-release.yml');
const publishWeb = new Workflow('publish-web.yml');

describe('workflows', () => {
  it('every workflow pins every action to a full commit SHA', () => {
    const workflows = Workflow.all();
    assert.ok(workflows.length >= 6);
    for (const workflow of workflows) {
      for (const step of workflow.steps().filter((item) => item.uses)) {
        assert.match(step.uses, PINNED, `${workflow.file}: ${step.uses}`);
      }
      for (const job of Object.values(workflow.jobs).filter(
        (item) => item.uses,
      )) {
        assert.ok(!job.uses.includes('@') || PINNED.test(job.uses));
      }
    }
  });

  it('every uses line names its version in a comment', () => {
    for (const workflow of Workflow.all()) {
      for (const line of workflow.text
        .split('\n')
        .filter((item) => /^\s*(- )?uses:/.test(item))) {
        assert.match(line, /@[0-9a-f]{40} # v\d/, `${workflow.file}: ${line}`);
      }
    }
  });

  it('no workflow uses long-lived AWS keys', () => {
    for (const workflow of Workflow.all()) {
      assert.doesNotMatch(
        workflow.text,
        /AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|secrets\.AWS/,
        workflow.file,
      );
    }
  });

  it('no run block interpolates ${{ }}: values go through env', () => {
    for (const workflow of Workflow.all()) {
      for (const step of workflow.steps().filter((item) => item.run)) {
        assert.doesNotMatch(
          step.run,
          /\$\{\{/,
          `${workflow.file}: ${step.run}`,
        );
      }
    }
  });

  it('the ci.yml terraform filter covers the infrastructure, every workflow, .nvmrc and the yaml dependency of the workflow tests', () => {
    const ci = new Workflow('ci.yml');
    const filters = parse(
      ci.job('changes').steps.find((step) => step.id === 'filter')!.with
        .filters,
    );
    for (const path of [
      'backend/infra/**',
      '.github/workflows/**',
      '.nvmrc',
      'backend/package.json',
      'pnpm-lock.yaml',
    ]) {
      assert.ok(
        filters.terraform.includes(path),
        `terraform filter misses ${path}`,
      );
    }
  });

  it('no workflow sets a variable that replaces a step of the real path', () => {
    for (const workflow of Workflow.all()) {
      const jobs = Object.values(workflow.jobs);
      const steps = workflow.steps();
      const set = [
        workflow.document.env,
        ...jobs.map((job) => job.env),
        ...steps.map((step) => step.env),
      ].flatMap((env) => Object.keys(env ?? {}));
      const scripts = steps.map((step) => step.run ?? '').join('\n');
      for (const name of REPLACEMENTS) {
        assert.ok(!set.includes(name), `${workflow.file} sets ${name}`);
        assert.doesNotMatch(
          scripts,
          new RegExp(`\\b${name}=`),
          `${workflow.file} sets ${name}`,
        );
      }
    }
  });

  it('ci.yml runs shellcheck over the pipeline scripts and the emulator replacements', () => {
    const ci = new Workflow('ci.yml');
    const step = ci.steps().find((item) => /^shellcheck /.test(item.run ?? ''));
    assert.ok(step, 'no step runs shellcheck');
    for (const glob of [
      '../scripts/*.sh',
      '../local/localstack/*.sh',
      '../emulator/pipeline/*',
    ]) {
      assert.ok(
        step.run.split(/\s+/).includes(glob),
        `shellcheck misses ${glob}`,
      );
    }
  });

  it('ci.yml runs actionlint in a job that ci-ok requires', () => {
    const ci = new Workflow('ci.yml');
    const job = Object.entries(ci.jobs).find(([, item]) =>
      (item.steps ?? []).some((step) => /actionlint/.test(step.run ?? '')),
    );
    assert.ok(job, 'no job runs actionlint');
    assert.ok(ci.job('ci-ok').needs.includes(job[0]));
  });
});

describe('deploy.yml', () => {
  it('starts after a successful CI run on main or by hand, never on push', () => {
    const on = deploy.document.on;
    assert.deepEqual(Object.keys(on).sort(), [
      'workflow_dispatch',
      'workflow_run',
    ]);
    assert.deepEqual(on.workflow_run.workflows, ['CI']);
    assert.deepEqual(on.workflow_run.branches, ['main']);
    assert.match(
      deploy.job('context').if,
      /github\.event\.workflow_run\.conclusion == 'success'/,
    );
    assert.match(
      deploy.job('context').if,
      /^vars\.AWS_DEPLOY_ROLE_ARN != '' && /,
    );
    assert.ok(Object.hasOwn(on.workflow_dispatch.inputs, 'rollback_to'));
  });

  it('skips the web and mobile publish jobs, as the deploy, while their role variable is empty', () => {
    assert.equal(
      new Workflow('publish-web.yml').job('build-and-publish').if,
      "vars.AWS_WEB_ROLE_ARN != ''",
    );
    assert.equal(
      new Workflow('mobile-release.yml').job('upload').if,
      "vars.AWS_PUBLISH_ROLE_ARN != ''",
    );
  });

  it('builds once, in dev, with the dev deploy role on a native ARM64 runner', () => {
    const build = deploy.job('build');
    assert.equal(build['runs-on'], 'ubuntu-24.04-arm');
    assert.equal(build.environment, 'dev');
    assert.deepEqual(deploy.roles(build), ['${{ vars.AWS_DEPLOY_ROLE_ARN }}']);
    assert.match(build.if, /needs\.context\.outputs\.build == 'true'/);
  });

  it('previews in the unreviewed <environment>-plan environment with the read-only plan role', () => {
    const preview = deploy.job('preview');
    assert.equal(
      preview.environment,
      '${{ needs.context.outputs.environment }}-plan',
    );
    assert.deepEqual(deploy.roles(preview), ['${{ vars.AWS_PLAN_ROLE_ARN }}']);
  });

  it('deploys in one job per environment, after the preview, with the deploy role', () => {
    const job = deploy.job('deploy');
    assert.equal(job.environment, '${{ needs.context.outputs.environment }}');
    assert.ok(job.needs.includes('preview'));
    assert.deepEqual(deploy.roles(job), ['${{ vars.AWS_DEPLOY_ROLE_ARN }}']);
    assert.ok(
      deploy.stepIndex(job, /promote-service\.sh/) <
        deploy.stepIndex(job, /deploy-environment\.sh/),
    );
  });

  it('removes the plan files in an always() step of every job that plans', () => {
    for (const name of ['preview', 'deploy']) {
      const job = deploy.job(name);
      const cleanup = job.steps.at(-1)!;
      assert.equal(cleanup.if, 'always()', name);
      assert.match(cleanup.run, /rm -rf .*terraform-plans/, name);
    }
  });

  it('passes the alarm email from the GitHub environment, never from the tfvars', () => {
    for (const name of ['preview', 'deploy']) {
      assert.equal(
        deploy.job(name).env.TF_VAR_alarm_email,
        '${{ vars.ALARM_EMAIL }}',
      );
    }
  });

  it('records each deploy on the commit, which a promotion and a rollback require', () => {
    const job = deploy.job('deploy');
    assert.equal(job.permissions.statuses, 'write');
    assert.match(
      job.steps.at(-2)!.run,
      /statuses\/\$COMMIT"? [\s\S]*deploy\/\$ENVIRONMENT/,
    );
    assert.match(deploy.job('context').steps[0].run, /deploy\/\$1/);
  });

  it('applies prod only when PROD_APPLY says so', () => {
    assert.match(deploy.job('deploy').if, /vars\.PROD_APPLY == 'true'/);
  });

  it('names no service: the list comes from the environment folders', () => {
    for (const name of SERVICE_NAMES) {
      assert.doesNotMatch(
        deploy.text,
        new RegExp(`(?<![-\\w])${name}(?![-\\w])`),
        name,
      );
    }
    assert.match(deploy.text, /environments\/dev\/services\/\*\//);
  });
});

describe('plan-pr.yml', () => {
  const job = planPr.job('plan');

  it('runs on pull requests and skips forks and repositories without the plan role', () => {
    assert.deepEqual(Object.keys(planPr.document.on), ['pull_request']);
    assert.equal(
      job.if,
      "github.event.pull_request.head.repo.full_name == github.repository && vars.AWS_PR_PLAN_ROLE_ARN != ''",
    );
  });

  it('requests only the PR plan role, outside any GitHub environment', () => {
    assert.deepEqual(planPr.roles(job), ['${{ vars.AWS_PR_PLAN_ROLE_ARN }}']);
    assert.equal(job.environment, undefined);
    assert.doesNotMatch(planPr.text, /AWS_DEPLOY_ROLE_ARN|AWS_PLAN_ROLE_ARN/);
  });

  it('plans only through plan-pr.sh, which never plans edge, and never applies', () => {
    const runs = job.steps
      .filter((step) => step.run)
      .map((step) => step.run)
      .join('\n');
    assert.match(runs, /backend\/infra\/scripts\/plan-pr\.sh/);
    assert.doesNotMatch(
      runs,
      /deploy-aws\.sh|deploy-environment\.sh|terraform /,
    );
    assert.doesNotMatch(runs, /\bapply\b/);
  });

  it('updates only its own comment, found by the marker plan-pr.sh writes first', () => {
    const stubs = new CommandStubs();
    const comment = join(stubs.dir, 'comment.md');
    const { status, stderr } = stubs.run('plan-pr.sh', [
      'HEAD',
      'HEAD',
      comment,
    ]);
    assert.equal(status, 0, stderr);
    const marker = readFileSync(comment, 'utf8').split('\n')[0];
    stubs.remove();
    assert.ok(marker.startsWith('<!-- ') && marker.endsWith(' -->'), marker);
    const post = job.steps.find((step) => step.name === 'Post the plan')!.run;
    assert.doesNotMatch(post, /--edit-last/);
    assert.ok(post.includes(marker), post);
    assert.match(post, /github-actions\[bot\]/);
  });

  it('removes the plan files in an always() step', () => {
    const cleanup = job.steps.at(-1)!;
    assert.equal(cleanup.if, 'always()');
    assert.match(cleanup.run, /terraform-plans/);
  });
});

describe('publish-web.yml', () => {
  const job = publishWeb.job('build-and-publish');

  it('builds through build-web.sh, without source maps, before publishing with the web role', () => {
    const runs = job.steps.map((step) => step.run ?? '').join('\n');
    assert.doesNotMatch(runs, /flutter build|--source-maps/);
    assert.ok(
      publishWeb.stepIndex(job, /build-web\.sh "\$ENVIRONMENT"/) <
        publishWeb.stepIndex(job, /publish-web\.sh "\$ENVIRONMENT"/),
    );
    assert.deepEqual(publishWeb.roles(job), ['${{ vars.AWS_WEB_ROLE_ARN }}']);
    assert.equal(
      job.environment,
      "${{ github.event_name == 'push' && 'dev' || inputs.environment }}",
    );
  });
});

describe('mobile-release.yml', () => {
  const android = mobileRelease.job('android');

  it('starts by hand or from a mobile-v* tag, and signs only from main or such a tag', () => {
    assert.deepEqual(Object.keys(mobileRelease.document.on).sort(), [
      'push',
      'workflow_dispatch',
    ]);
    assert.deepEqual(mobileRelease.document.on.push, {
      tags: ['mobile-v*'],
    });
    assert.equal(
      android.if,
      "github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/mobile-v')",
    );
  });

  it('reads the keystore only in the mobile-release environment', () => {
    assert.equal(android.environment, 'mobile-release');
    for (const [name, job] of Object.entries(mobileRelease.jobs)) {
      if (job.environment === 'mobile-release') continue;
      assert.doesNotMatch(
        JSON.stringify(job),
        /secrets\.ANDROID_/,
        `${name} reads a signing secret`,
      );
    }
    for (const workflow of Workflow.all().filter(
      (item) => item.file !== 'mobile-release.yml',
    )) {
      assert.doesNotMatch(workflow.text, /ANDROID_KEY/, workflow.file);
    }
  });

  it('fails without the keystore instead of signing with the debug key, and removes it afterwards', () => {
    const steps = android.steps;
    const prepare = steps[mobileRelease.stepIndex(android, /Prepare signing/)];
    for (const secret of [
      'KEYSTORE_BASE64',
      'KEYSTORE_PASSWORD',
      'KEY_ALIAS',
      'KEY_PASSWORD',
    ]) {
      assert.ok(prepare.run.includes(`-z "$${secret}"`), secret);
    }
    assert.match(prepare.run, /exit 1/);
    assert.doesNotMatch(prepare.run, /exit 0|debug/);
    const builds = steps
      .map((step, index): [string, number] => [step.run ?? '', index])
      .filter(([run]) => /flutter build (apk|appbundle) --release/.test(run));
    assert.equal(builds.length, 2);
    const cleanup =
      steps[mobileRelease.stepIndex(android, /Remove the keystore/)];
    assert.equal(cleanup.if, 'always()');
    assert.match(cleanup.run, /app\/release\.jks key\.properties$/);
    assert.ok(
      builds.every(
        ([, index]) =>
          index > steps.indexOf(prepare) && index < steps.indexOf(cleanup),
      ),
    );
  });

  it('uploads the signed .aab to dev with the publish role, after the signed build', () => {
    const upload = mobileRelease.job('upload');
    assert.equal(upload.needs, 'android');
    assert.equal(upload.environment, 'dev');
    assert.deepEqual(mobileRelease.roles(upload), [
      '${{ vars.AWS_PUBLISH_ROLE_ARN }}',
    ]);
    assert.match(
      upload.steps.at(-1)!.run,
      /^backend\/infra\/scripts\/publish-mobile\.sh dev$/,
    );
    assert.ok(
      !existsSync(join(WORKFLOWS_DIR, 'publish-mobile.yml')),
      'an unsigned .aab must not be published by another workflow',
    );
  });
});

/** The pipeline scripts a set of workflows runs, followed through the scripts and modules they call. */
class PipelineClosure {
  static #REFERENCE =
    /(?:backend\/infra\/scripts\/|\$SCRIPTS_DIR\/|from '\.\/)([\w.-]+\.(?:sh|ts))/g;

  static of(workflows: Workflow[]): string[] {
    const seen = new Set<string>();
    const pending = workflows.flatMap((workflow) =>
      PipelineClosure.#references(workflow.text),
    );
    while (pending.length > 0) {
      const file = pending.pop()!;
      if (seen.has(file) || !existsSync(join(ScriptRunner.scriptsDir, file)))
        continue;
      seen.add(file);
      pending.push(
        ...PipelineClosure.#references(
          readFileSync(join(ScriptRunner.scriptsDir, file), 'utf8'),
        ),
      );
    }
    return [...seen].sort();
  }

  static #references(text: string): string[] {
    return [...text.matchAll(PipelineClosure.#REFERENCE)].map(
      ([, file]) => file,
    );
  }
}

describe('pipeline scripts', () => {
  it('read no tfvars themselves: Terraform reads them, and each service settings come from service-base outputs', () => {
    const closure = PipelineClosure.of([deploy, planPr]);
    assert.ok(closure.includes('deploy-environment.sh'));
    assert.ok(closure.includes('plan-changes.ts'));
    assert.ok(!closure.includes('tfvars-values.ts'), closure.join(', '));
    assert.ok(!closure.includes('environment-mocks.ts'), closure.join(', '));
  });

  it('refuse every replacement runtime.json lists outside the emulator, each in the script that reads it', () => {
    const guarded = ['deploy-environment.sh', 'promote-service.sh'].flatMap(
      (script) => {
        const text = readFileSync(
          join(ScriptRunner.scriptsDir, script),
          'utf8',
        );
        const names = REAL_PATH_GUARD.exec(text)?.[1].split(' ') ?? [];
        for (const name of names) {
          assert.match(
            text,
            new RegExp(`\\$\\{${name}:-`),
            `${script} guards ${name} but does not read it`,
          );
        }
        return names;
      },
    );
    assert.deepEqual(guarded.sort(), [...REPLACEMENTS].sort());
  });
});
