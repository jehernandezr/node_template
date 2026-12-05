import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  ArtifactSmoke,
  CommandRunner,
  ServiceArtifacts,
  SmokeEnvironment,
} from '../artifact-smoke.mjs';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');

/**
 * Records docker calls and answers them from a script of exit codes and standard errors; `--output` writes the
 * package entries and, unless told otherwise, the RDS CA bundle.
 */
class FakeDocker {
  static REFUSAL = {
    '{{.State.Status}}': 'exited',
    '{{.State.ExitCode}}': '1',
    'logs unit-tasks-no-environment': 'DEPLOY_ENVIRONMENT is required',
  };

  constructor(
    entries,
    failures = {},
    errors = {},
    bundle = true,
    outputs = FakeDocker.REFUSAL,
  ) {
    this.entries = bundle ? [...entries, ArtifactSmoke.CA_BUNDLE] : entries;
    this.failures = failures;
    this.errors = errors;
    this.outputs = outputs;
    this.calls = [];
  }

  run(command, args) {
    this.calls.push(args.join(' '));
    const output = args.find((arg) => arg.startsWith('type=local,dest='));
    if (output !== undefined) {
      const dir = output.slice('type=local,dest='.length);
      for (const entry of this.entries) writeFileSync(join(dir, entry), '');
      mkdirSync(join(dir, 'node_modules'));
    }
    const matching = (script) =>
      Object.entries(script).find(([pattern]) =>
        args.join(' ').includes(pattern),
      )?.[1];
    return {
      status: matching(this.failures) ?? 0,
      stdout: matching(this.outputs) ?? '',
      stderr: matching(this.errors) ?? '',
    };
  }
}

/** Never waits. */
class InstantSleeper {
  sleep() {}
}

/** A service list and its entries, without reading the repository. */
class FixedArtifacts {
  entries() {
    return ['http.mjs', 'worker.mjs', 'migrate.mjs', 'lambda.mjs'];
  }
}

const smokeWith = (docker, workDir) =>
  new ArtifactSmoke({
    root: ROOT,
    prefix: 'unit',
    services: ['tasks'],
    artifacts: new FixedArtifacts(),
    runner: docker,
    sleeper: new InstantSleeper(),
    log: () => {},
    workDir,
  });

describe('ArtifactSmoke', () => {
  const dirs = [];
  const workDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'artifact-smoke-test-'));
    dirs.push(dir);
    return dir;
  };
  after(() =>
    dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
  );

  it('migrates once with the shard declaration, waits for readiness, loads the handler and cleans up', () => {
    const docker = new FakeDocker(new FixedArtifacts().entries());

    assert.equal(smokeWith(docker, workDir()).run(), 0);

    const index = (pattern) =>
      docker.calls.findIndex((call) => call.includes(pattern));
    const migrations = docker.calls.filter((call) =>
      call.includes('migrate.mjs all'),
    );
    assert.equal(migrations.length, 1);
    assert.match(
      migrations[0],
      / -e MIGRATE_SHARD_INSTANCES=\{"tasks_shard_0":"main","tasks_shard_1":"main"\} /,
    );
    assert.ok(!docker.calls.some((call) => /\bshard_instances\b/i.test(call)));
    assert.ok(index('/health/ready') > docker.calls.lastIndexOf(migrations[0]));
    assert.ok(index("import('./lambda.mjs')") > index('--target lambda'));
    const builds = docker.calls.filter((call) => call.startsWith('build '));
    assert.equal(builds.length, 2);
    for (const build of builds) {
      assert.match(build, /--platform linux\/arm64 /);
    }
    const refusal = docker.calls.find((call) =>
      call.includes('--name unit-tasks-no-environment'),
    );
    assert.ok(
      index('--name unit-tasks-no-environment') > index('/health/ready'),
    );
    assert.match(
      refusal,
      /--env-file \S+tasks-no-environment\.env unit\/tasks:smoke$/,
    );
    assert.deepEqual(docker.calls.slice(-4), [
      'rm -f unit-valkey',
      'rm -f unit-postgres',
      'network rm unit-net',
      'rmi unit/tasks:smoke',
    ]);
  });

  it('fails when migrate exits non-zero and still removes what it started', () => {
    const docker = new FakeDocker(new FixedArtifacts().entries(), {
      'migrate.mjs all': 1,
    });

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.ok(!docker.calls.some((call) => call.includes('/health/ready')));
    assert.ok(docker.calls.includes('rm -f unit-postgres'));
    assert.equal(docker.calls.at(-1), 'rmi unit/tasks:smoke');
  });

  it('fails when the service never answers ready', () => {
    const docker = new FakeDocker(new FixedArtifacts().entries(), {
      '/health/ready': 1,
    });

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.equal(
      docker.calls.filter((call) => call.includes('/health/ready')).length,
      ArtifactSmoke.PROBE_ATTEMPTS,
    );
    assert.ok(docker.calls.includes('logs --tail 50 unit-tasks'));
  });

  it('fails when the image starts without DEPLOY_ENVIRONMENT', () => {
    const docker = new FakeDocker(
      new FixedArtifacts().entries(),
      {},
      {},
      true,
      { '{{.State.Status}}': 'exited', '{{.State.ExitCode}}': '0' },
    );

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.ok(!docker.calls.some((call) => call.includes('--target lambda')));
    assert.ok(docker.calls.includes('rm -f unit-tasks-no-environment'));
  });

  it('leaves DEPLOY_ENVIRONMENT out of the file of the refusal check only', () => {
    const dir = workDir();
    const docker = new FakeDocker(new FixedArtifacts().entries());
    const smoke = smokeWith(docker, dir);
    const envFile = join(dir, 'tasks.env');
    writeFileSync(
      envFile,
      'NODE_ENV=production\nDEPLOY_ENVIRONMENT=local\nSERVICE_NAME=tasks\n',
    );

    smoke.checkRefusesWithoutEnvironment('tasks', 'unit/tasks:smoke', envFile);

    assert.equal(
      readFileSync(join(dir, 'tasks-no-environment.env'), 'utf8'),
      'NODE_ENV=production\nSERVICE_NAME=tasks\n',
    );
    assert.match(readFileSync(envFile, 'utf8'), /^DEPLOY_ENVIRONMENT=local$/m);
  });

  it('fails when the Lambda package lacks an entry point', () => {
    const docker = new FakeDocker(['http.mjs', 'lambda.mjs']);

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.ok(
      !docker.calls.some((call) => call.includes("import('./lambda.mjs')")),
    );
  });

  it('fails when the Lambda package lacks the RDS CA bundle', () => {
    const docker = new FakeDocker(
      new FixedArtifacts().entries(),
      {},
      {},
      false,
    );

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.ok(
      !docker.calls.some((call) => call.includes("import('./lambda.mjs')")),
    );
  });

  it('loads the RDS CA bundle in the image and in the Lambda package from the paths service-base names', () => {
    const docker = new FakeDocker(new FixedArtifacts().entries());

    assert.equal(smokeWith(docker, workDir()).run(), 0);

    const image = docker.calls.find((call) =>
      call.includes(`NODE_EXTRA_CA_CERTS=${ArtifactSmoke.IMAGE_CA_BUNDLE}`),
    );
    assert.ok(image.includes('--entrypoint node unit/tasks:smoke'));
    const lambda = docker.calls.find((call) =>
      call.includes("import('./lambda.mjs')"),
    );
    assert.ok(
      lambda.includes(`NODE_EXTRA_CA_CERTS=${ArtifactSmoke.LAMBDA_CA_BUNDLE}`),
    );
    const serviceBase = readFileSync(
      join(ROOT, 'backend/infra/terraform/stacks/service-base/main.tf'),
      'utf8',
    );
    assert.ok(serviceBase.includes(`"${ArtifactSmoke.IMAGE_CA_BUNDLE}"`));
    assert.ok(serviceBase.includes(`"${ArtifactSmoke.LAMBDA_CA_BUNDLE}"`));
  });

  it('fails when Node ignores the RDS CA bundle of the image', () => {
    const docker = new FakeDocker(
      new FixedArtifacts().entries(),
      {},
      {
        [`NODE_EXTRA_CA_CERTS=${ArtifactSmoke.IMAGE_CA_BUNDLE}`]:
          'Warning: Ignoring extra certs from `/app/rds-ca-bundle.pem`, load failed',
      },
    );

    assert.equal(smokeWith(docker, workDir()).run(), 1);
    assert.ok(!docker.calls.some((call) => call.includes('--target lambda')));
  });

  it('loads the Lambda handler in the Lambda Node.js runtime image, not in the service image', () => {
    const docker = new FakeDocker(new FixedArtifacts().entries());

    assert.equal(smokeWith(docker, workDir()).run(), 0);

    const load = docker.calls.find((call) =>
      call.includes("import('./lambda.mjs')"),
    );
    assert.ok(load.includes('--platform linux/arm64 '));
    assert.ok(
      load.includes(`--entrypoint node ${ArtifactSmoke.LAMBDA_RUNTIME} -e`),
    );
    assert.ok(!load.includes('unit/tasks:smoke'));
  });

  it('pins the Lambda runtime image by digest on the Node major of .nvmrc and the service-lambda runtime', () => {
    const major = readFileSync(join(ROOT, '.nvmrc'), 'utf8')
      .trim()
      .split('.')[0];
    assert.match(
      ArtifactSmoke.LAMBDA_RUNTIME,
      new RegExp(
        `^public\\.ecr\\.aws/lambda/nodejs:${major}@sha256:[0-9a-f]{64}$`,
      ),
    );
    assert.match(
      readFileSync(
        join(
          ROOT,
          'backend/infra/terraform/modules/service-lambda/variables.tf',
        ),
        'utf8',
      ),
      new RegExp(`default\\s+= "nodejs${major}\\.x"`),
    );
  });

  it('runs the PostgreSQL and Valkey images that the compose file pins', () => {
    const images = smokeWith(new FakeDocker([]), workDir()).composeImages();
    assert.match(
      images.postgres,
      /^pgvector\/pgvector:.+@sha256:[0-9a-f]{64}$/,
    );
    assert.match(
      images.valkey,
      /^valkey\/valkey-bundle:.+@sha256:[0-9a-f]{64}$/,
    );
  });
});

describe('CommandRunner', () => {
  it('copies the error output of an inherited run to its transcript and keeps its exit code', () => {
    const dir = mkdtempSync(join(tmpdir(), 'command-runner-'));
    const transcript = join(dir, 'transcript.log');

    const result = new CommandRunner().run(
      'bash',
      ['-c', 'echo to-stdout; echo to-stderr >&2; exit 3'],
      { inherit: true, transcript },
    );

    assert.equal(result.status, 3);
    assert.equal(readFileSync(transcript, 'utf8'), 'to-stderr\n');
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('ServiceArtifacts', () => {
  const artifacts = new ServiceArtifacts(ROOT);

  it('finds the five deployable services', () => {
    assert.deepEqual(artifacts.services(), [
      'billing',
      'identity',
      'notifications',
      'reports',
      'tasks',
    ]);
  });

  it('has every service bundle http, worker, lambda and migrate, and identity seed, signing-keys and tenant-move too', () => {
    for (const service of artifacts.services()) {
      const entries = artifacts.entries(service);
      for (const entry of ServiceArtifacts.REQUIRED_ENTRIES) {
        assert.ok(
          entries.includes(`${entry}.mjs`),
          `${service} lacks ${entry}.mjs`,
        );
      }
    }
    for (const entry of ['seed.mjs', 'signing-keys.mjs', 'tenant-move.mjs']) {
      assert.ok(artifacts.entries('identity').includes(entry));
    }
  });
});

describe('SmokeEnvironment', () => {
  const settings = readFileSync(join(ROOT, SmokeEnvironment.SETTINGS), 'utf8');

  it('keeps every secret out of the committed settings', () => {
    const names = settings.split('\n').map((line) => line.split('=')[0]);
    for (const secret of [
      ...SmokeEnvironment.SECRETS,
      'DB_PASSWORD',
      'IDENTITY_SIGNING_KEYS',
    ]) {
      assert.ok(
        !names.includes(secret),
        `${secret} must be generated, not stored`,
      );
    }
  });

  it('points each service at its own databases and prefix with secrets generated per run', () => {
    const first = new SmokeEnvironment(ROOT, 'db', 'cache');
    const second = new SmokeEnvironment(ROOT, 'db', 'cache');
    const variables = (text) =>
      Object.fromEntries(
        text
          .trim()
          .split('\n')
          .map((line) => [
            line.slice(0, line.indexOf('=')),
            line.slice(line.indexOf('=') + 1),
          ]),
      );
    const tasks = variables(first.forService('tasks'));

    assert.equal(tasks.SERVICE_NAME, 'tasks');
    assert.equal(tasks.DB_CATALOG_NAME, 'tasks_catalog');
    assert.equal(tasks.VALKEY_KEY_PREFIX, 'tasks');
    assert.equal(tasks.VALKEY_URL, 'redis://cache:6379');
    assert.deepEqual(JSON.parse(tasks.DB_INSTANCES), {
      main: { primary: { host: 'db', port: 5432 } },
    });
    assert.equal(JSON.parse(tasks.IDENTITY_SIGNING_KEYS)[0].crv, 'P-256');
    assert.notEqual(
      tasks.INTERNAL_API_SHARED_SECRET,
      variables(second.forService('tasks')).INTERNAL_API_SHARED_SECRET,
    );
  });
});

describe('service.Dockerfile', () => {
  const dockerfile = readFileSync(join(ROOT, ArtifactSmoke.DOCKERFILE), 'utf8');
  const nvmrc = readFileSync(join(ROOT, '.nvmrc'), 'utf8').trim();

  it('pins the Node base image of .nvmrc by digest', () => {
    const base = /^FROM (\S+) AS base$/m.exec(dockerfile)?.[1] ?? '';
    assert.match(
      base,
      new RegExp(
        `^node:${nvmrc.replaceAll('.', '\\.')}-alpine[\\d.]*@sha256:[0-9a-f]{64}$`,
      ),
    );
  });

  it('installs production node_modules with pnpm deploy and runs http.mjs as a non-root user', () => {
    assert.match(
      dockerfile,
      /pnpm --filter @node-template\/backend deploy --legacy --prod --frozen-lockfile/,
    );
    const runtime = dockerfile.slice(dockerfile.lastIndexOf('\nFROM '));
    assert.match(runtime, /^USER node$/m);
    assert.match(runtime, /^CMD \["node", "http\.mjs"\]$/m);
  });

  it('has a lambda stage with the bundles and node_modules', () => {
    const lambda =
      /^FROM scratch AS lambda$([\s\S]*?)^FROM /m.exec(dockerfile)?.[1] ?? '';
    assert.match(
      lambda,
      /COPY --from=dependencies \/deploy\/node_modules \/node_modules/,
    );
    assert.match(lambda, /COPY backend\/dist\/\$\{SERVICE\}\/ \//);
  });

  it('copies the RDS CA bundle the bootstrap Lambda uses into the image and the Lambda package', () => {
    const bundle =
      'backend/infra/terraform/modules/rds-postgres/lambda/db_bootstrap/rds-ca-bundle.pem';
    const lambda =
      /^FROM scratch AS lambda$([\s\S]*?)^FROM /m.exec(dockerfile)?.[1] ?? '';
    const runtime = dockerfile.slice(dockerfile.lastIndexOf('\nFROM '));
    assert.ok(
      lambda.includes(`COPY --chmod=0444 ${bundle} /rds-ca-bundle.pem`),
    );
    assert.ok(
      runtime.includes(`COPY --chmod=0444 ${bundle} ./rds-ca-bundle.pem`),
    );
    assert.match(
      readFileSync(join(ROOT, bundle), 'utf8'),
      /^-----BEGIN CERTIFICATE-----$/m,
    );
  });
});

describe('terraform entry points', () => {
  const files = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      if (entry.name.startsWith('.')) return [];
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return files(path);
      return entry.name.endsWith('.tf') ? [path] : [];
    });

  it('no module, stack or example runs a .js bundle, since the bundler emits .mjs', () => {
    const offenders = files(join(ROOT, 'backend/infra/terraform')).filter(
      (file) => /"node",\s*"[\w./-]+\.js"/.test(readFileSync(file, 'utf8')),
    );
    assert.deepEqual(offenders, []);
  });
});

describe('.dockerignore', () => {
  it('excludes everything except the manifests pnpm deploy reads and the bundles', () => {
    const lines = readFileSync(join(ROOT, '.dockerignore'), 'utf8')
      .split('\n')
      .filter((line) => line !== '' && !line.startsWith('#'));
    assert.equal(lines[0], '*');
    assert.deepEqual(lines.filter((line) => line.startsWith('!')).sort(), [
      '!backend/dist/',
      '!backend/infra/terraform/modules/rds-postgres/lambda/db_bootstrap/rds-ca-bundle.pem',
      '!backend/package.json',
      '!package.json',
      '!pnpm-lock.yaml',
      '!pnpm-workspace.yaml',
    ]);
  });
});
