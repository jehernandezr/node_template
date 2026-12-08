import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ArtifactManifest } from '../artifact-manifest.ts';
import { CommandStubs } from './utils/command-stubs.ts';

const DIGEST = `sha256:${'a'.repeat(64)}`;
const SHA256 = 'b'.repeat(64);
const COMMIT = 'abc1234';

describe('ArtifactManifest', () => {
  const manifest = new ArtifactManifest({
    commit: COMMIT,
    services: { tasks: { digest: DIGEST, sha256: SHA256 } },
  });

  it('pins the image by digest and the package by object version in each account', () => {
    assert.deepEqual(
      manifest.variables('tasks', {
        registry: '222222222222.dkr.ecr.us-east-1.amazonaws.com',
        ecrPrefix: 'nt-staging',
        bucket: 'nt-staging-artifacts',
        objectVersion: 'v7',
      }),
      {
        TF_VAR_image: `222222222222.dkr.ecr.us-east-1.amazonaws.com/nt-staging/tasks@${DIGEST}`,
        TF_VAR_lambda_package: JSON.stringify({
          s3_bucket: 'nt-staging-artifacts',
          s3_key: `lambda/tasks/${COMMIT}.zip`,
          s3_object_version: 'v7',
        }),
      },
    );
  });

  it('refuses a malformed digest, hash or commit, and an empty manifest', () => {
    assert.throws(
      () =>
        new ArtifactManifest({
          commit: COMMIT,
          services: { tasks: { digest: 'sha256:short', sha256: SHA256 } },
        }),
      /tasks is not valid/,
    );
    assert.throws(
      () =>
        new ArtifactManifest({
          commit: 'main',
          services: { tasks: { digest: DIGEST, sha256: SHA256 } },
        }),
      /no valid commit/,
    );
    assert.throws(
      () => new ArtifactManifest({ commit: COMMIT, services: {} }),
      /no service/,
    );
  });

  it('refuses a service it does not hold', () => {
    assert.throws(() => manifest.entry('billing'), /no artifacts for billing/);
  });
});

describe('artifact scripts dry run', () => {
  let stubs: CommandStubs;
  beforeEach(() => {
    stubs = new CommandStubs();
  });
  afterEach(() => stubs.remove());

  const base = () => ({
    ECR_PREFIX: 'fixture-dev',
    ARTIFACTS_BUCKET: 'fixture-artifacts',
    ARTIFACTS_DIR: join(stubs.dir, 'artifacts'),
  });

  it('publish-service.sh builds, pushes and uploads once, and records the digest and the hash', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '111111111111\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://111111111111.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images .*--query', `${DIGEST}\n`)
      .on('aws', '^ecr describe-images', '', 254)
      .on('aws', '^s3api head-object', '', 254)
      .on('sha256sum', '', `${SHA256}  x.zip\n`);

    const { status, stderr, log } = stubs.run(
      'publish-service.sh',
      ['fixture-fargate'],
      base(),
    );

    assert.equal(status, 0, stderr);
    const writes = log.filter((line) => line.startsWith('+ '));
    assert.match(writes[0], /^\+ pnpm nx run fixture-fargate:build$/);
    assert.ok(
      writes.some((line) =>
        /docker build .*--platform linux\/arm64 .*-t 111111111111\.dkr\.ecr\.us-east-1\.amazonaws\.com\/fixture-dev\/fixture-fargate:sha-abc1234 /.test(
          line,
        ),
      ),
    );
    assert.ok(writes.some((line) => /^\+ docker push /.test(line)));
    assert.ok(
      writes.some((line) =>
        /^\+ aws s3 cp \S+ s3:\/\/fixture-artifacts\/lambda\/fixture-fargate\/abc1234\.zip --metadata sha256=b{64}$/.test(
          line,
        ),
      ),
    );
    assert.deepEqual(
      JSON.parse(
        readFileSync(
          join(stubs.dir, 'artifacts', 'entries', 'fixture-fargate.json'),
          'utf8',
        ),
      ),
      { digest: DIGEST, sha256: SHA256 },
    );
  });

  it('publish-service.sh keeps an image already pushed for the commit', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '111111111111\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://111111111111.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object', `${SHA256}\n`)
      .on('sha256sum', '', `${SHA256}  x.zip\n`);

    const { status, log } = stubs.run(
      'publish-service.sh',
      ['fixture-fargate'],
      base(),
    );

    assert.equal(status, 0);
    assert.ok(!log.some((line) => /docker push|aws s3 cp/.test(line)));
  });

  it('publish-service.sh stops when the commit already has another package', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '111111111111\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://111111111111.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object', `${'c'.repeat(64)}\n`)
      .on('sha256sum', '', `${SHA256}  x.zip\n`);

    const { status, stderr } = stubs.run(
      'publish-service.sh',
      ['fixture-fargate'],
      base(),
    );

    assert.equal(status, 1);
    assert.match(stderr, /already holds another package/);
  });

  function manifestFile() {
    return stubs.write('manifest.json', {
      commit: COMMIT,
      services: { 'fixture-lambda': { digest: DIGEST, sha256: SHA256 } },
    });
  }

  const promotion = () => ({
    ...base(),
    ECR_PREFIX: 'fixture-staging',
    ARTIFACTS_BUCKET: 'fixture-staging-artifacts',
    SOURCE_REGISTRY: '111111111111.dkr.ecr.us-east-1.amazonaws.com',
    SOURCE_ECR_PREFIX: 'fixture-dev',
    SOURCE_ARTIFACTS_BUCKET: 'fixture-dev-artifacts',
  });

  it('promote-service.sh copies the image by digest and the package after checking its hash', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', '', 254)
      .on('aws', '^s3api head-object', '', 254)
      .on('sha256sum', '', `${SHA256}  x.zip\n`);

    const { status, stderr, log } = stubs.run(
      'promote-service.sh',
      [manifestFile(), 'fixture-lambda'],
      promotion(),
    );

    assert.equal(status, 0, stderr);
    assert.ok(
      log.includes(
        `+ crane copy 111111111111.dkr.ecr.us-east-1.amazonaws.com/fixture-dev/fixture-lambda@${DIGEST} 222222222222.dkr.ecr.us-east-1.amazonaws.com/fixture-staging/fixture-lambda:sha-abc1234`,
      ),
    );
    assert.ok(
      log.some((line) =>
        /^> aws s3 cp s3:\/\/fixture-dev-artifacts\/lambda\/fixture-lambda\/abc1234\.zip /.test(
          line,
        ),
      ),
    );
    assert.ok(
      log.some((line) =>
        /^\+ aws s3 cp \S+ s3:\/\/fixture-staging-artifacts\/lambda\/fixture-lambda\/abc1234\.zip --metadata sha256=b{64}$/.test(
          line,
        ),
      ),
    );
  });

  it('promote-service.sh copies the image with the command CRANE names, where the registry is not ECR', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', '', 254)
      .on('aws', '^s3api head-object', `${SHA256}\n`);

    const { status, stderr, log } = stubs.run(
      'promote-service.sh',
      [manifestFile(), 'fixture-lambda'],
      {
        ...promotion(),
        EMULATOR_STATE_DIR: stubs.dir,
        AWS_ENDPOINT_URL: 'http://127.0.0.1:4566',
        CRANE: '/emulator/pipeline/crane',
      },
    );

    assert.equal(status, 0, stderr);
    assert.ok(
      log.includes(
        `+ /emulator/pipeline/crane copy 111111111111.dkr.ecr.us-east-1.amazonaws.com/fixture-dev/fixture-lambda@${DIGEST} 222222222222.dkr.ecr.us-east-1.amazonaws.com/fixture-staging/fixture-lambda:sha-abc1234`,
      ),
    );
    assert.ok(!log.some((line) => line.startsWith('+ crane ')));
  });

  it('promote-service.sh refuses CRANE outside the emulator and inside GitHub Actions, before any copy', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', '', 254)
      .on('aws', '^s3api head-object', `${SHA256}\n`);
    for (const runtime of [
      {},
      {
        EMULATOR_STATE_DIR: stubs.dir,
        AWS_ENDPOINT_URL: 'http://127.0.0.1:4566',
        GITHUB_ACTIONS: 'true',
      },
      {
        EMULATOR_STATE_DIR: stubs.dir,
        AWS_ENDPOINT_URL: 'https://sts.amazonaws.com',
      },
    ]) {
      const { status, stderr, log } = stubs.run(
        'promote-service.sh',
        [manifestFile(), 'fixture-lambda'],
        { ...promotion(), ...runtime, CRANE: '/emulator/pipeline/crane' },
      );

      assert.equal(status, 2, JSON.stringify(runtime));
      assert.match(stderr, /CRANE replaces a step of the real path/);
      assert.ok(!log.some((line) => line.includes(' copy ')));
    }
  });

  it('promote-service.sh stops before the upload when the dev package does not match the manifest', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object', '', 254)
      .on('sha256sum', '', `${'d'.repeat(64)}  x.zip\n`);

    const { status, stderr, log } = stubs.run(
      'promote-service.sh',
      [manifestFile(), 'fixture-lambda'],
      promotion(),
    );

    assert.equal(status, 1);
    assert.match(stderr, /not the b{64} of the manifest/);
    assert.ok(!log.some((line) => line.startsWith('+ aws s3 cp')));
  });

  it('verify-artifacts.sh writes the Terraform variables of each service that matches', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object .*Metadata', `${SHA256}\n`)
      .on('aws', '^s3api head-object .*VersionId', 'v3\n');

    const { status } = stubs.run(
      'verify-artifacts.sh',
      [manifestFile()],
      promotion(),
    );

    assert.equal(status, 0);
    const file = join(stubs.dir, 'artifacts', 'fixture-lambda.env');
    assert.equal(
      readFileSync(file, 'utf8'),
      `TF_VAR_image='222222222222.dkr.ecr.us-east-1.amazonaws.com/fixture-staging/fixture-lambda@${DIGEST}'\nTF_VAR_lambda_package='{"s3_bucket":"fixture-staging-artifacts","s3_key":"lambda/fixture-lambda/abc1234.zip","s3_object_version":"v3"}'\n`,
    );
    const sourced = spawnSync(
      'bash',
      [
        '-c',
        'set -a; source "$1"; printf %s "$TF_VAR_lambda_package"',
        'bash',
        file,
      ],
      { encoding: 'utf8' },
    );
    assert.deepEqual(JSON.parse(sourced.stdout), {
      s3_bucket: 'fixture-staging-artifacts',
      s3_key: 'lambda/fixture-lambda/abc1234.zip',
      s3_object_version: 'v3',
    });
  });

  it('verify-artifacts.sh stops on a package whose hash differs', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object .*Metadata', `${'e'.repeat(64)}\n`);

    const { status, stderr } = stubs.run(
      'verify-artifacts.sh',
      [manifestFile()],
      promotion(),
    );

    assert.equal(status, 1);
    assert.match(stderr, /Package mismatch for fixture-lambda/);
    assert.ok(!existsSync(join(stubs.dir, 'artifacts', 'fixture-lambda.env')));
  });

  it('verify-artifacts.sh lets a preview name the artifacts a promotion has not copied yet', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', '', 254)
      .on('aws', '^s3api head-object', '', 254);

    const { status } = stubs.run('verify-artifacts.sh', [manifestFile()], {
      ...promotion(),
      ALLOW_MISSING: '1',
    });

    assert.equal(status, 0);
    assert.match(
      readFileSync(join(stubs.dir, 'artifacts', 'fixture-lambda.env'), 'utf8'),
      /^TF_VAR_lambda_package='\{"s3_bucket":"fixture-staging-artifacts","s3_key":"lambda\/fixture-lambda\/abc1234\.zip"\}'$/m,
    );
  });

  it('verify-artifacts.sh stops on a missing image outside a preview', () => {
    stubs
      .on('aws', '^sts get-caller-identity', '222222222222\n')
      .on(
        'aws',
        '^ecr get-authorization-token',
        'https://222222222222.dkr.ecr.us-east-1.amazonaws.com\n',
      )
      .on('aws', '^ecr describe-images', '', 254);

    const { status, stderr } = stubs.run(
      'verify-artifacts.sh',
      [manifestFile()],
      promotion(),
    );

    assert.equal(status, 1);
    assert.match(stderr, /Digest mismatch for fixture-lambda/);
  });

  it('artifact-manifest.sh reads the manifest of a deployed commit from the account', () => {
    stubs
      .on('aws', '^ecr describe-images', `${DIGEST}\n`)
      .on('aws', '^s3api head-object', `${SHA256}\n`);

    const { status, stdout } = stubs.run(
      'artifact-manifest.sh',
      ['dev', 'def5678'],
      base(),
    );

    assert.equal(status, 0);
    assert.deepEqual(JSON.parse(stdout), {
      commit: 'def5678',
      services: Object.fromEntries(
        ['fixture-fargate', 'fixture-lambda', 'fixture-mixed'].map(
          (service) => [service, { digest: DIGEST, sha256: SHA256 }],
        ),
      ),
    });
  });

  it('run-one-off-task.sh registers the task with the image and runs it in the private subnets', () => {
    const task = stubs.write('task.json', {
      cluster_arn: 'arn:aws:ecs:us-east-1:111111111111:cluster/fixture-dev',
      subnet_ids: ['subnet-a'],
      security_group_ids: ['sg-a'],
      task_role_arn: 'arn:aws:iam::111111111111:role/migrate',
      execution_role_arn: 'arn:aws:iam::111111111111:role/migrate-execution',
      log_group_name: '/ecs/fixture-dev/migrate',
      cpu: 256,
      memory: 512,
      environment: {},
      secrets: {},
    });

    const { status, log } = stubs.run('run-one-off-task.sh', [
      task,
      'migrate',
      'fixture-dev-tasks-migrate',
      `repo@${DIGEST}`,
    ]);

    assert.equal(status, 0);
    assert.deepEqual(log, [
      '+ aws ecs register-task-definition --cli-input-json file://fixture-dev-tasks-migrate.json',
      `+ aws ecs run-task --cluster arn:aws:ecs:us-east-1:111111111111:cluster/fixture-dev --task-definition fixture-dev-tasks-migrate --launch-type FARGATE --network-configuration '{"awsvpcConfiguration":{"subnets":["subnet-a"],"securityGroups":["sg-a"],"assignPublicIp":"DISABLED"}}'`,
    ]);
  });
});
