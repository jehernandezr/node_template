import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const BACKEND = join(ScriptRunner.scriptsDir, '..', '..');
const SERVICE_BASE = join(
  BACKEND,
  'infra',
  'terraform',
  'stacks',
  'service-base',
);

/** The services that ship a seed entrypoint and the services whose service-base outputs a seed task. */
class SeedTasks {
  /**
   * The services whose app has `src/entrypoints/seed.ts`, which the pipeline must run after deploying.
   * @returns Service names, sorted.
   */
  static shipped(): string[] {
    const apps = join(BACKEND, 'apps');
    return readdirSync(apps)
      .filter((name) =>
        existsSync(join(apps, name, 'src', 'entrypoints', 'seed.ts')),
      )
      .sort();
  }

  /**
   * The services the `seeded_services` local of service-base names, whose `seed_task` output is not null.
   * @returns Service names, sorted.
   */
  static declared(): string[] {
    const main = readFileSync(join(SERVICE_BASE, 'main.tf'), 'utf8');
    const list = /^\s*seeded_services\s*=\s*\[([^\]]*)\]/m.exec(main)?.[1];
    assert.ok(list !== undefined, 'service-base declares seeded_services');
    return [...list.matchAll(/"([^"]+)"/g)].map(([, name]) => name).sort();
  }
}

describe('seed tasks', () => {
  it('outputs a seed task for exactly the services that ship a seed entrypoint', () => {
    const shipped = SeedTasks.shipped();

    assert.ok(shipped.includes('identity'), 'the apps are read');
    assert.deepEqual(SeedTasks.declared(), shipped);
    assert.match(
      readFileSync(join(SERVICE_BASE, 'outputs.tf'), 'utf8'),
      /output "seed_task" \{[^}]*value\s*=\s*contains\(local\.seeded_services, local\.svc\)/,
    );
  });
});
