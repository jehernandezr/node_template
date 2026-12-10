import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');

describe('service.Dockerfile', () => {
  const dockerfile = readFileSync(
    join(ScriptRunner.scriptsDir, 'service.Dockerfile'),
    'utf8',
  );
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
  const files = (dir: string): string[] =>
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
