import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  accessSync,
  appendFileSync,
  constants,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ContainerEngine,
  EmulatorEndpoints,
  EmulatorStack,
} from '../emulator.ts';
import {
  EmulatorRuntimeEnvironment,
  SimulatedDeploy,
  TerraformPluginRetry,
  type StackOutputs,
} from '../simulated-deploy.ts';
import {
  EmulatedAccount,
  EmulatorRegistry,
  StagingRehearsal,
} from '../staging-rehearsal.ts';
import type {
  CommandOptions,
  CommandResult,
} from '../../scripts/command-runner.ts';

const ROOT = resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
const SERVICES = ['billing', 'identity', 'notifications', 'reports', 'tasks'];
const SHARED = ['global', 'network', 'platform', 'data', 'messaging', 'edge'];
const HEAD = 'c'.repeat(40);
const MANIFEST_BODY = JSON.stringify({
  schemaVersion: 2,
  mediaType: 'application/vnd.oci.image.manifest.v1+json',
  config: {
    mediaType: 'application/vnd.oci.image.config.v1+json',
    digest: `sha256:${'1'.repeat(64)}`,
    size: 1,
  },
  layers: [
    {
      mediaType: 'application/vnd.oci.image.layer.v1.tar+gzip',
      digest: `sha256:${'2'.repeat(64)}`,
      size: 2,
    },
  ],
});
const DIGEST = `sha256:${createHash('sha256').update(MANIFEST_BODY).digest('hex')}`;
const MARKER = '0190a1b2-0000-7000-8000-000000000001';

const environmentOf = (backend: string): string =>
  /environments\/([a-z]+)\//.exec(backend)?.[1] ?? 'dev';

const PLUGIN_TIMEOUT = `Error: ${TerraformPluginRetry.MESSAGE}\n`;

/** Builds the result of one faked command. */
type Answer = (
  stdout?: string,
  status?: number,
  stderr?: string,
) => CommandResult;

/**
 * Answers like the emulator and the pipeline scripts: outputs by the state the last init chose, the manifest of the
 * registry, the preview folders deploy-environment.sh writes, the manifest artifact-manifest.sh prints, the rows of
 * the drill, and a refusal for a promotion or a deploy of a changed digest. Each option breaks one of them:
 * `pluginTimeout` gives the provider plugin timeout to its `run` of deploy-environment.sh, `times` times, exiting with
 * its `status` before anything is written, or after the preview is written when `status` is 0, with a stray file
 * a rerun must not find; `rollbackPlansMoreFrom` plans the data stack from that rollback preview on. Like the
 * command runner, an inherited run returns no output and copies its error output to its `transcript`. `leftovers`
 * lists each preview that found a file of an earlier run in its folder.
 */
class FakeRehearsal {
  options: {
    runningDigest?: string;
    prodObjects?: number;
    mountStatus?: string;
    tamperedPromotion?: number;
    pluginTimeout?: { run: string; times: number; status: number };
    rollbackPlansMore?: boolean;
    rollbackPlansMoreFrom?: number;
    rollbackRunsTask?: boolean;
    secondPlanChanges?: boolean;
    prodExtraKey?: boolean;
    fakeStarts?: boolean;
    fakeFailsOtherwise?: boolean;
  };
  calls: { line: string; options: CommandOptions }[];
  backend: string;
  rollbackPreviews: number;
  leftovers: string[];

  static PREVIEWS = ['preview', 'rollback-preview'];
  static STRAY = 'stray.changes.json';

  constructor(options: FakeRehearsal['options'] = {}) {
    this.options = options;
    this.calls = [];
    this.backend = '';
    this.rollbackPreviews = 0;
    this.leftovers = [];
  }

  run(
    command: string,

    args: string[],

    options: CommandOptions = {},
  ): CommandResult {
    const line = [command, ...args].join(' ');
    this.calls.push({ line, options });
    const answer = (stdout = '', status = 0, stderr = '') =>
      FakeRehearsal.answer(options, { status, stdout, stderr });
    const init = args.find((arg) => arg.startsWith('-backend-config='));
    if (init !== undefined) this.backend = init;
    if (line.startsWith('git rev-parse')) return answer(`${HEAD}\n`);
    if (line.includes(' output -json'))
      return answer(JSON.stringify(this.outputs()));
    if (command === 'bash') return this.script(args, options.env ?? {}, answer);
    if (command === 'curl') return this.registry(line, answer);
    if (line.includes('ecr describe-images')) return answer('', 254);
    if (line.includes('--format {{.Config.Image}}')) {
      return answer(
        `127.0.0.1:15000/000000000002/node-template-staging/x@${this.options.runningDigest ?? DIGEST}\n`,
      );
    }
    if (line.includes('rds describe-db-instances')) {
      return answer('node-template-staging-postgres\n');
    }
    if (line.includes('ecr list-images'))
      return answer('[{"imageTag":"sha-1"}]');
    if (line.includes('list-object-versions')) {
      return answer(
        '{"Versions":[{"Key":"lambda/tasks/1.zip","VersionId":"v1","Size":3}]}',
      );
    }
    if (command === 'timeout') return this.fakeProviderStart(answer);
    if (args[0] === 'cp') mkdirSync(args[2], { recursive: true });
    if (command === 'python3' && args.includes('zipfile'))
      writeFileSync(args[4], 'zip');
    if (line.includes('get-secret-value'))
      return answer('{"email":"smoke@example.test"}\n');
    if (line.includes('create-hosted-zone')) return answer('/hostedzone/Z1\n');
    if (line.includes('list-objects-v2'))
      return answer(`${this.options.prodObjects ?? 0}\n`);
    if (line.includes('SELECT count(*) FROM tasks WHERE id'))
      return answer('1\n');
    if (line.includes('SELECT count(*) FROM tasks')) return answer('3\n');
    if (line.includes('SELECT id FROM tasks')) return answer(`${MARKER}\n`);
    if (line.includes('FROM migrations'))
      return answer('AddTasks1790000000000\n');
    return answer();
  }

  static answer(options: CommandOptions, result: CommandResult): CommandResult {
    if (!options.inherit) return result;
    if (options.transcript !== undefined && result.stderr !== '')
      appendFileSync(options.transcript, result.stderr);
    return { status: result.status, stdout: '', stderr: '' };
  }

  outputs() {
    const environment = environmentOf(this.backend);
    const prefix = `node-template-${environment}`;
    if (this.backend.includes('/global/')) {
      return {
        ecr_repository_prefix: { value: prefix },
        artifacts_bucket: { value: `${prefix}-artifacts` },
      };
    }
    if (this.backend.includes('/data/')) {
      return {
        service_databases: {
          value: Object.fromEntries(
            SERVICES.map((service) => [
              service,
              { catalog: `${service}_catalog`, shards: [`${service}_shard_0`] },
            ]),
          ),
        },
      };
    }
    if (this.backend.includes('/platform/')) {
      return {
        smoke_inbox_queue_url: {
          value: `http://localhost:4566/000000000002/${prefix}-smoke-inbox`,
        },
        smoke_email_domain: { value: `smoke-inbox.${environment}.example.com` },
      };
    }
    return {};
  }

  registry(line: string, answer: Answer): CommandResult {
    if (line.includes('/manifests/') && !line.includes(' PUT '))
      return answer(MANIFEST_BODY);
    if (line.includes('mount='))
      return answer(this.options.mountStatus ?? '201');
    return answer();
  }

  script(
    args: string[],
    env: NodeJS.ProcessEnv,
    answer: Answer,
  ): CommandResult {
    const [script, environment, mode] = [
      args[0].split('/').at(-1),
      args[1],
      args[2],
    ];
    if (script === 'promote-service.sh' && args[1].includes('tampered')) {
      return answer('', this.options.tamperedPromotion ?? 1);
    }
    if (script === 'artifact-manifest.sh') {
      return answer(
        JSON.stringify({
          commit: args[2],
          services: Object.fromEntries(
            SERVICES.map((service) => [
              service,
              { digest: DIGEST, sha256: 'a'.repeat(64) },
            ]),
          ),
        }),
      );
    }
    if (script !== 'deploy-environment.sh') return answer();
    if (env.MANIFEST?.includes('tampered'))
      return answer('', 1, 'Digest mismatch for billing');
    const timeout = this.options.pluginTimeout;
    const timedOut =
      timeout?.run === `${environment} ${mode}` && timeout.times > 0;
    if (timedOut) timeout.times -= 1;
    if (timedOut && timeout.status !== 0) {
      return answer('', timeout.status, PLUGIN_TIMEOUT);
    }
    const folder = env.PREVIEW_DIR!;
    if (
      FakeRehearsal.PREVIEWS.includes(mode) &&
      existsSync(join(folder, FakeRehearsal.STRAY))
    ) {
      this.leftovers.push(`${environment} ${mode}`);
    }
    const write = (label: string, document: unknown): void => {
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, `${label}.changes.json`),
        JSON.stringify(document),
      );
    };
    if (mode === 'rollback-preview') {
      this.rollbackPreviews += 1;
      for (const service of SERVICES)
        write(`services-${service}`, { changes: [] });
      if (
        this.options.rollbackPlansMore ||
        this.rollbackPreviews >=
          (this.options.rollbackPlansMoreFrom ?? Infinity)
      ) {
        write('data', { changes: [] });
      }
    }
    if (mode === 'deploy') {
      const envDir = join(env.ARTIFACTS_DIR!, '..', '..', '..', 'env');
      mkdirSync(envDir, { recursive: true });
      for (const service of SERVICES) {
        writeFileSync(
          join(envDir, `${service}.env`),
          `DEPLOY_ENVIRONMENT=${environment}\n`,
        );
      }
    }
    if (mode === 'rollback' && this.options.rollbackRunsTask) {
      appendFileSync(
        join(env.ARTIFACTS_DIR!, '..', EmulatedAccount.ONE_OFF_LOG),
        'migrate tasks\n',
      );
    }
    if (mode === 'preview') {
      const labels = [
        ...SHARED,
        ...SERVICES.flatMap((service) => [
          `services-${service}-base`,
          `services-${service}`,
        ]),
      ];
      for (const label of labels) {
        const planned =
          environment !== 'prod' || ['global', 'network'].includes(label);
        write(
          label,
          planned
            ? {
                changes:
                  this.options.secondPlanChanges &&
                  env.PREVIEW_DIR!.endsWith('second-plan')
                    ? [{ address: 'aws_s3_bucket.files', actions: ['update'] }]
                    : [],
                ...(environment === 'prod' && this.options.prodExtraKey
                  ? { plan: 'saved' }
                  : {}),
              }
            : { changes: [], unplanned: true },
        );
      }
    }
    if (timedOut) writeFileSync(join(folder, FakeRehearsal.STRAY), '{}');
    return answer('', 0, timedOut ? PLUGIN_TIMEOUT : '');
  }

  fakeProviderStart(answer: Answer): CommandResult {
    if (this.options.fakeStarts) return answer();
    if (this.options.fakeFailsOtherwise) {
      return answer('', 125, 'Error: unable to pull the image of billing\n');
    }
    return answer(
      '',
      1,
      'Invalid configuration (1 issue):\n  BILLING_PAYMENT_PROVIDER: BILLING_PAYMENT_PROVIDER must be none in staging\n',
    );
  }

  lines() {
    return this.calls.map((call) => call.line);
  }

  scripts() {
    return this.calls
      .filter((call) => call.line.startsWith('bash '))
      .map((call) => {
        const [, script, ...rest] = call.line.split(' ');
        return [script.split('/').at(-1), ...rest].join(' ');
      });
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

/** Prepares nothing: the work tree gets the environment values of the repository. */
class CopyingTerraform {
  prepare(target: string): string[] {
    cpSync(
      join(ROOT, 'backend/infra/terraform/environments'),
      join(target, 'backend/infra/terraform/environments'),
      {
        recursive: true,
      },
    );
    return [];
  }

  undeletableTypes(): string[] {
    return [];
  }
}

const folders: string[] = [];
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const rehearsalWith = (fake: FakeRehearsal) => {
  const workDir = mkdtempSync(join(tmpdir(), 'staging-rehearsal-'));
  folders.push(workDir);
  const env = {
    PATH: process.env.PATH,
    AWS_PROFILE: 'staging-admin',
    CONTAINER_ENGINE: 'docker',
  };
  const stack = new EmulatorStack({
    root: ROOT,
    engine: new ContainerEngine({ runner: fake, env }),
    runner: fake,
    sleeper: new InstantSleeper(),
    stateDir: workDir,
    log: () => {},
    env,
    profile: EmulatorStack.FULL,
  });
  const lines: string[] = [];
  const shared = {
    root: ROOT,
    stack,
    terraform: new CopyingTerraform(),
    endpoints: new EmulatorEndpoints(ROOT),
    runner: fake,
    sleeper: new InstantSleeper(),
    log: (line: string): void => {
      lines.push(line);
    },
    env,
    workDir,
    gatewayPort: '18580',
  };
  const terraform = shared.terraform;
  terraform.prepare(workDir);
  const dev = new SimulatedDeploy({ ...shared, build: false, keep: true });
  const rehearsal = new StagingRehearsal({ ...shared, stateDir: workDir });
  return { dev, rehearsal, lines, workDir };
};

const indexAfter = (lines: string[], pattern: RegExp, from: number): number => {
  const index = lines.findIndex((line, at) => at > from && pattern.test(line));
  assert.notEqual(index, -1, `no line matches ${pattern} after ${from}`);
  return index;
};

describe('StagingRehearsal', () => {
  it('publishes dev, promotes by digest, deploys staging, rolls back and forward, drills, previews prod and destroys', () => {
    const fake = new FakeRehearsal();
    const { dev, rehearsal, lines } = rehearsalWith(fake);

    rehearsal.run(dev);

    const scripts = fake.scripts();
    let at = -1;
    for (const pattern of [
      /^deploy-aws\.sh plan global$/,
      /^deploy-aws\.sh apply global$/,
      /^promote-service\.sh \S+tampered-manifest\.json billing$/,
      /^deploy-environment\.sh staging preview$/,
      new RegExp(
        `^promote-service\\.sh \\S+artifact-manifest-${HEAD}\\.json billing$`,
      ),
      /^promote-service\.sh \S+artifact-manifest-[0-9a-f]{40}\.json tasks$/,
      /^deploy-environment\.sh staging deploy$/,
      /^deploy-environment\.sh staging deploy$/,
      /^deploy-environment\.sh staging preview$/,
      new RegExp(`^artifact-manifest\\.sh staging ${HEAD}$`),
      /^deploy-environment\.sh staging rollback-preview$/,
      /^deploy-environment\.sh staging rollback$/,
      /^artifact-manifest\.sh staging [0-9a-f]{40}$/,
      /^deploy-environment\.sh staging rollback$/,
      /^deploy-environment\.sh prod preview$/,
      /^deploy-aws\.sh destroy service tasks$/,
      /^deploy-aws\.sh destroy global$/,
    ]) {
      at = indexAfter(scripts, pattern, at);
    }
    const all = fake.lines();
    const destroy = all.findIndex((line) =>
      line.endsWith('deploy-aws.sh destroy service tasks'),
    );
    for (const pattern of [
      /^aws rds modify-db-instance --db-instance-identifier node-template-staging-postgres --no-deletion-protection /,
      /^aws ecr batch-delete-image --repository-name node-template-staging\/tasks --image-ids /,
      /^aws s3api delete-objects --bucket node-template-staging-artifacts --delete \{"Objects":\[\{"Key":"lambda\/tasks\/1\.zip","VersionId":"v1"\}\]\}$/,
    ]) {
      const index = all.findIndex((line) => pattern.test(line));
      assert.ok(index !== -1 && index < destroy, String(pattern));
    }
    assert.ok(
      lines.some((line) =>
        /A changed digest in the manifest stops the promotion/.test(line),
      ),
    );
    assert.ok(
      lines.some((line) =>
        /The prod preview planned global, network; not planned yet: data/.test(
          line,
        ),
      ),
    );
    assert.ok(
      lines.some((line) =>
        /The restore drill of staging recovered the marker/.test(line),
      ),
    );
  });

  it('starts each account from an empty folder, so a run never reads the bootstrap or the tasks of an earlier one', () => {
    const fake = new FakeRehearsal();
    const { dev, rehearsal, workDir } = rehearsalWith(fake);
    const earlier = join(workDir, EmulatedAccount.ACCOUNTS, 'staging');
    mkdirSync(earlier, { recursive: true });
    writeFileSync(join(earlier, EmulatedAccount.BOOTSTRAPPED), '');
    writeFileSync(
      join(earlier, EmulatedAccount.ONE_OFF_LOG),
      'migrate tasks\n',
    );

    rehearsal.run(dev);

    assert.ok(!existsSync(join(earlier, EmulatedAccount.BOOTSTRAPPED)));
    assert.deepEqual(rehearsal.staging!.oneOffTasks(), []);
  });

  it('publishes each build of dev under sha-<commit> with its digest and each package with its SHA-256', () => {
    const fake = new FakeRehearsal();
    const { dev, rehearsal, workDir } = rehearsalWith(fake);

    const manifests = rehearsal.publish(dev, rehearsal.commits(dev));

    const release = JSON.parse(
      readFileSync(manifests[SimulatedDeploy.RELEASE], 'utf8'),
    );
    assert.equal(release.commit, HEAD);
    assert.equal(release.services.tasks.digest, DIGEST);
    assert.ok(
      fake
        .lines()
        .some((line) =>
          new RegExp(
            `^aws ecr put-image --repository-name node-template-dev/tasks --image-tag sha-${HEAD} .* --image-digest ${DIGEST}$`,
          ).test(line),
        ),
    );
    assert.ok(
      fake
        .lines()
        .some((line) =>
          new RegExp(
            `^aws s3 cp \\S+ s3://node-template-dev-artifacts/lambda/tasks/${HEAD}\\.zip --metadata sha256=[0-9a-f]{64}$`,
          ).test(line),
        ),
    );
    assert.ok(workDir);
  });

  it('runs the pipeline scripts of staging as its own account with only the replacements runtime.json lists', () => {
    const fake = new FakeRehearsal();
    const { dev, rehearsal } = rehearsalWith(fake);

    rehearsal.run(dev);

    const settings = EmulatorRuntimeEnvironment.read(ROOT);
    const deploy = fake.calls.find((call) =>
      call.line.endsWith('deploy-environment.sh staging deploy'),
    )!;
    const env = deploy.options.env!;
    assert.equal(env.AWS_ACCESS_KEY_ID, settings.accounts.staging);
    assert.equal(env.ENV, 'staging');
    assert.equal(env.AWS_PROFILE, undefined);
    assert.equal(env.SMOKE_BASE_URL, 'http://127.0.0.1:18580');
    assert.match(env.SMOKE_MOTO_URL!, /^http:\/\/127\.0\.0\.1:\d+$/);
    for (const [name, swap] of Object.entries(settings.pipeline)) {
      assert.ok(env[name], name);
      if (swap.command !== undefined) {
        assert.equal(env[name], join(ROOT, swap.command));
        accessSync(env[name], constants.X_OK);
      }
    }
    const swapped = [
      'ONE_OFF_TASK',
      'SERVICE_STABLE',
      'CRANE',
      'SMOKE_BASE_URL',
      'SMOKE_MOTO_URL',
    ];
    assert.deepEqual(Object.keys(settings.pipeline).sort(), swapped.sort());
  });

  it('runs a deploy-environment.sh mode again after Terraform timed out starting a provider plugin, and goes on', () => {
    const fake = new FakeRehearsal({
      pluginTimeout: { run: 'staging deploy', status: 1, times: 1 },
    });
    const { dev, rehearsal, lines } = rehearsalWith(fake);

    rehearsal.run(dev);

    const deploys = fake
      .scripts()
      .filter((line) => line === 'deploy-environment.sh staging deploy');
    assert.equal(deploys.length, 3);
    assert.ok(
      lines.includes(
        `deploy-environment.sh staging deploy failed with "${TerraformPluginRetry.MESSAGE}" (run 1 of 3); running it again.`,
      ),
    );
  });

  it('previews again before it runs a deploy or a rollback again, as require_reviewed asks of an operator', () => {
    for (const [mode, reviewed] of [
      ['deploy', 'preview'],
      ['rollback', 'rollback-preview'],
    ]) {
      const fake = new FakeRehearsal({
        pluginTimeout: { run: `staging ${mode}`, status: 1, times: 1 },
      });
      const { dev, rehearsal } = rehearsalWith(fake);

      rehearsal.run(dev);

      const runs = fake
        .scripts()
        .filter((line) => line.startsWith('deploy-environment.sh staging '));
      const retried = [mode, reviewed, mode]
        .map((run) => `deploy-environment.sh staging ${run}`)
        .join('\n');
      assert.ok(runs.join('\n').includes(retried), runs.join('\n'));
    }
  });

  it('previews again when a passing preview logged the provider plugin timeout, which recorded a stack as not planned', () => {
    const fake = new FakeRehearsal({
      pluginTimeout: { run: 'staging preview', status: 0, times: 1 },
    });
    const { dev, rehearsal, lines } = rehearsalWith(fake);

    rehearsal.run(dev);

    const runs = fake
      .scripts()
      .filter((line) => line.startsWith('deploy-environment.sh staging '));
    assert.deepEqual(runs.slice(0, 3), [
      'deploy-environment.sh staging preview',
      'deploy-environment.sh staging preview',
      'deploy-environment.sh staging deploy',
    ]);
    assert.deepEqual(fake.leftovers, []);
    assert.ok(
      lines.includes(
        `deploy-environment.sh staging preview failed with "${TerraformPluginRetry.MESSAGE}" (run 1 of 3); running it again.`,
      ),
    );
  });

  it('stops when every preview logged the provider plugin timeout, although each passed', () => {
    const fake = new FakeRehearsal({
      pluginTimeout: { run: 'staging preview', status: 0, times: Infinity },
    });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      new RegExp(
        `deploy-environment.sh staging preview passed: Terraform failed with "${TerraformPluginRetry.MESSAGE}" on all 3 runs`,
      ),
    );
  });

  it('stops when a promotion of a changed digest goes on', () => {
    const fake = new FakeRehearsal({ tamperedPromotion: 0 });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /promotion of a manifest with a changed digest went on/,
    );
    assert.ok(
      !fake.scripts().some((line) => line.startsWith('deploy-environment.sh')),
    );
  });

  it('stops when the rollback plans a stack other than the service stacks', () => {
    const fake = new FakeRehearsal({ rollbackPlansMore: true });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /rollback planned more than the service stacks: data\.changes\.json/,
    );
    assert.ok(
      !fake
        .scripts()
        .some((line) => line === 'deploy-environment.sh staging rollback'),
    );
  });

  it('stops when the preview a rerun of the rollback ran plans a stack other than the service stacks', () => {
    const fake = new FakeRehearsal({
      pluginTimeout: { run: 'staging rollback', status: 1, times: 1 },
      rollbackPlansMoreFrom: 2,
    });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /rollback planned more than the service stacks: data\.changes\.json/,
    );
  });

  it('stops when the rollback runs a one-off task', () => {
    const fake = new FakeRehearsal({ rollbackRunsTask: true });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /rollback ran one-off tasks: migrate tasks/,
    );
  });

  it('stops when an API runs another digest than the manifest after the rollback', () => {
    const fake = new FakeRehearsal({
      runningDigest: `sha256:${'9'.repeat(64)}`,
    });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(() => rehearsal.run(dev), /after the rollback, billing runs/);
  });

  it('stops when billing starts in staging with the fake payment provider', () => {
    const fake = new FakeRehearsal({ fakeStarts: true });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /billing started in staging with BILLING_PAYMENT_PROVIDER=fake/,
    );
  });

  it('stops when billing fails to start in staging for a reason other than the payment provider', () => {
    const fake = new FakeRehearsal({ fakeFailsOtherwise: true });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /billing failed to start in staging without the configuration error on BILLING_PAYMENT_PROVIDER[\s\S]*unable to pull the image/,
    );
  });

  it('removes the hosted zone and the state bucket of prod after its preview, and when the preview fails', () => {
    for (const options of [{}, { prodObjects: 2 }]) {
      const fake = new FakeRehearsal(options);
      const { dev, rehearsal } = rehearsalWith(fake);

      try {
        rehearsal.run(dev);
      } catch (error) {
        assert.match((error as Error).message, /prod preview left 2 objects/);
      }

      const lines = fake.lines();
      const preview = lines.findIndex((line) =>
        line.endsWith('deploy-environment.sh prod preview'),
      );
      for (const pattern of [
        /route53 delete-hosted-zone --id \/hostedzone\/Z1$/,
        /s3 rb s3:\/\/node-template-prod-tfstate --force$/,
      ]) {
        const index = lines.findIndex((line) => pattern.test(line));
        assert.ok(index > preview, String(pattern));
      }
    }
  });

  it('stops when the second plan of staging changes something', () => {
    const fake = new FakeRehearsal({ secondPlanChanges: true });
    const { dev, rehearsal } = rehearsalWith(fake);

    assert.throws(
      () => rehearsal.run(dev),
      /second plan of staging is not empty: .*changes 1 addresses/,
    );
  });

  it('stops when the prod preview keeps more than addresses and actions, or applied something', () => {
    for (const [options, message] of [
      [
        { prodExtraKey: true },
        /prod preview holds more than addresses and actions: global: plan/,
      ],
      [
        { prodObjects: 2 },
        /prod preview left 2 objects in node-template-prod-tfstate/,
      ],
    ] as [FakeRehearsal['options'], RegExp][]) {
      const fake = new FakeRehearsal(options);
      const { dev, rehearsal } = rehearsalWith(fake);

      assert.throws(() => rehearsal.run(dev), message);
      assert.ok(
        !fake
          .scripts()
          .some((line) => line.startsWith('deploy-aws.sh destroy')),
      );
    }
  });

  it('runs the staging services from their env files with the staging environment', () => {
    const fake = new FakeRehearsal();
    const { dev, rehearsal } = rehearsalWith(fake);
    const staging = rehearsal.account('staging');
    mkdirSync(staging.envDir, { recursive: true });
    for (const service of SERVICES) {
      writeFileSync(
        join(staging.envDir, `${service}.env`),
        `DEPLOY_ENVIRONMENT=${service === 'reports' ? 'dev' : 'staging'}\n`,
      );
    }

    assert.throws(
      () => rehearsal.expectStagingConfiguration(staging),
      /reports does not run with DEPLOY_ENVIRONMENT=staging/,
    );
    assert.ok(dev);
  });
});

describe('EmulatorRegistry', () => {
  const registryWith = (fake: FakeRehearsal) =>
    new EmulatorRegistry({
      root: ROOT,
      runner: fake,
      engine: new ContainerEngine({
        runner: fake,
        env: { CONTAINER_ENGINE: 'podman' },
      }),
      sleeper: new InstantSleeper(),
      env: {},
      workDir: mkdtempSync(join(tmpdir(), 'registry-')),
      settings: EmulatorRuntimeEnvironment.read(ROOT).registry,
    });

  it('copies an image by digest across accounts with mounted blobs and the same manifest bytes, then records it', () => {
    const fake = new FakeRehearsal();
    const registry = registryWith(fake);
    folders.push(registry.workDir);

    registry.copy(
      `000000000000.dkr.ecr.us-east-1.amazonaws.com/node-template-dev/tasks@${DIGEST}`,
      `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks:sha-${HEAD}`,
    );

    const lines = fake.lines();
    assert.equal(
      lines.filter((line) =>
        /-X POST http:\/\/127\.0\.0\.1:15000\/v2\/000000000002\/node-template-staging\/tasks\/blobs\/uploads\/\?mount=sha256:\S+&from=000000000000\/node-template-dev\/tasks$/.test(
          line,
        ),
      ).length,
      2,
    );
    assert.ok(
      lines.some((line) =>
        /-X PUT .*\/v2\/000000000002\/node-template-staging\/tasks\/manifests\/sha-c+$/.test(
          line,
        ),
      ),
    );
    assert.ok(
      lines.some((line) =>
        new RegExp(
          `^aws ecr put-image --repository-name node-template-staging/tasks --image-tag sha-${HEAD} .* --image-digest ${DIGEST}$`,
        ).test(line),
      ),
    );
  });

  it('refuses a source whose manifest has another digest, and a blob it cannot mount', () => {
    const registry = registryWith(new FakeRehearsal());
    folders.push(registry.workDir);
    assert.throws(
      () =>
        registry.copy(
          `000000000000.dkr.ecr.us-east-1.amazonaws.com/node-template-dev/tasks@sha256:${'0'.repeat(64)}`,
          `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks:sha-${HEAD}`,
        ),
      /answered the manifest/,
    );
    const unmounted = registryWith(new FakeRehearsal({ mountStatus: '202' }));
    folders.push(unmounted.workDir);
    assert.throws(
      () =>
        unmounted.copy(
          `000000000000.dkr.ecr.us-east-1.amazonaws.com/node-template-dev/tasks@${DIGEST}`,
          `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks:sha-${HEAD}`,
        ),
      /did not mount/,
    );
  });

  it('pulls by digest over plain HTTP with Podman and reads only ECR references', () => {
    const fake = new FakeRehearsal();
    const registry = registryWith(fake);
    folders.push(registry.workDir);

    const local = registry.pull(
      `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks@${DIGEST}`,
    );

    assert.equal(
      local,
      `127.0.0.1:15000/000000000002/node-template-staging/tasks@${DIGEST}`,
    );
    assert.ok(fake.lines().includes(`podman pull --tls-verify=false ${local}`));
    assert.throws(
      () => EmulatorRegistry.parse('nt-emulator/tasks:release'),
      /not an ECR image reference/,
    );
  });
});

describe('EmulatedAccount', () => {
  const accountWith = (fake: FakeRehearsal) => {
    const { rehearsal, workDir } = rehearsalWith(fake);
    const account = rehearsal.account('staging');
    account.env.ECR_PREFIX = 'node-template-staging';
    return { account, workDir };
  };

  it('runs a one-off task as its task definition, with the bootstrap of the data stack before the first one', () => {
    const fake = new FakeRehearsal();
    const { account, workDir } = accountWith(fake);
    account.bootstrapDatabases = () =>
      fake.calls.push({ line: 'bootstrap' } as FakeRehearsal['calls'][number]);
    account.expectReplica = () => {};
    account.runtimeEnvironment = {
      forService: (service: string, environment: Record<string, string>) => ({
        ...environment,
        SERVICE: service,
      }),
    } as unknown as EmulatorRuntimeEnvironment;
    const task = join(workDir, 'task.json');
    writeFileSync(
      task,
      JSON.stringify({
        cluster_arn: 'arn:cluster',
        environment: { DEPLOY_ENVIRONMENT: 'staging' },
        secrets: {},
      }),
    );
    const image = `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks@${DIGEST}`;

    account.oneOffTask(
      task,
      'migrate',
      'node-template-staging-tasks-migrate',
      image,
    );
    account.oneOffTask(task, 'seed', 'node-template-staging-tasks-seed', image);

    const lines = fake.lines();
    assert.equal(lines.filter((line) => line === 'bootstrap').length, 1);
    assert.ok(
      lines.some((line) =>
        new RegExp(
          `run --rm --network nt-emulator .*127\\.0\\.0\\.1:15000/000000000002/node-template-staging/tasks@${DIGEST} node migrate\\.mjs all$`,
        ).test(line),
      ),
    );
    assert.deepEqual(account.oneOffTasks(), ['migrate tasks', 'seed tasks']);
    assert.throws(
      () =>
        account.serviceOf('node-template-staging-payments-migrate', 'migrate'),
      /names no service of staging/,
    );
  });

  it('runs the API and one worker from their task definitions, without QUEUE_URL, and the gateway after the last service', () => {
    const fake = new FakeRehearsal();
    const { account, workDir } = accountWith(fake);
    account.runtimeEnvironment = {
      forService: (service: string, environment: Record<string, string>) =>
        environment,
    } as unknown as EmulatorRuntimeEnvironment;
    account.outputs = () =>
      ({
        ecs_services: {
          value: {
            api: { name: 'tasks-api' },
            rt: { name: 'tasks-rt' },
            triggers: { name: 'tasks-triggers' },
          },
        },
      }) as unknown as StackOutputs;
    account.taskContainer = (cluster, name) => ({
      image: `000000000002.dkr.ecr.us-east-1.amazonaws.com/node-template-staging/tasks@${DIGEST}`,
      command: name.includes('triggers') ? ['node', 'worker.mjs'] : undefined,
      environment: [
        { name: 'DEPLOY_ENVIRONMENT', value: 'staging' },
        { name: 'QUEUE_URL', value: 'http://queue' },
      ],
    });
    const base = join(workDir, 'base.json');
    writeFileSync(
      base,
      JSON.stringify({
        migrate_task: { value: { cluster_arn: 'arn:cluster' } },
      }),
    );

    account.serviceStable('tasks', base);

    const lines = fake.lines();
    assert.ok(
      lines.some((line) =>
        /run -d --name nt-emulator-tasks --network nt-emulator --network-alias tasks /.test(
          line,
        ),
      ),
    );
    assert.ok(
      lines.some((line) =>
        /--network-alias tasks-worker .* node worker\.mjs$/.test(line),
      ),
    );
    assert.doesNotMatch(
      readFileSync(join(account.envDir, 'tasks-worker.env'), 'utf8'),
      /QUEUE_URL/,
    );
    assert.match(
      readFileSync(join(account.envDir, 'tasks.env'), 'utf8'),
      /QUEUE_URL/,
    );
    assert.ok(
      lines.some((line) => /run -d --name nt-emulator-gateway /.test(line)),
    );
  });

  it('reads the plan variables of a service stack from the file verify-artifacts.sh wrote', () => {
    const { account } = accountWith(new FakeRehearsal());
    mkdirSync(account.artifactsDir, { recursive: true });
    writeFileSync(
      join(account.artifactsDir, 'tasks.env'),
      `TF_VAR_image=registry/tasks@${DIGEST}\nTF_VAR_lambda_package='{"s3_key":"lambda/tasks/x.zip"}'\n`,
    );

    assert.deepEqual(account.variablesOf(['service', 'tasks']), {
      TF_VAR_image: `registry/tasks@${DIGEST}`,
      TF_VAR_lambda_package: '{"s3_key":"lambda/tasks/x.zip"}',
    });
    assert.deepEqual(account.variablesOf(['data']), {});
  });
});
