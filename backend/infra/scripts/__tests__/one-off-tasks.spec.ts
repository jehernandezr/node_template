import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const BACKEND = join(ScriptRunner.scriptsDir, '..', '..');
const ENVIRONMENTS = join(BACKEND, 'infra', 'terraform', 'environments');
const RUNTIME = [
  'http',
  'instrumentation',
  'lambda',
  'long-job',
  'migrate',
  'worker',
];
const ON_DEMAND = ['tenant-move'];

/** The one-off entrypoints each app ships and the one-off tasks each service-base tfvars declares. */
class OneOffTasks {
  /**
   * The entrypoints of an app the pipeline runs once per deploy: neither a runtime nor run on demand by a runbook.
   * @param service Service name.
   * @returns Entrypoint names, sorted.
   */
  static shipped(service: string): string[] {
    const dir = join(BACKEND, 'apps', service, 'src', 'entrypoints');
    return readdirSync(dir)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => file.slice(0, -'.ts'.length))
      .filter((name) => !RUNTIME.includes(name) && !ON_DEMAND.includes(name))
      .sort();
  }

  /**
   * The keys of `one_off_tasks` in the service-base tfvars of a service.
   * @param file Path of the tfvars file.
   * @returns Task names, sorted; empty when the file declares none.
   */
  static declared(file: string): string[] {
    const block = /^one_off_tasks\s*=\s*\{\n([\s\S]*?)^\}/m.exec(
      readFileSync(file, 'utf8'),
    )?.[1];
    if (block === undefined) {
      return [];
    }
    return [...block.matchAll(/^\s+([a-z][a-z0-9-]*)\s*=/gm)]
      .map(([, name]) => name)
      .sort();
  }

  /**
   * Every service-base tfvars of every environment.
   * @returns Environment, service and file of each.
   */
  static files(): { environment: string; service: string; file: string }[] {
    return readdirSync(ENVIRONMENTS).flatMap((environment) => {
      const services = join(ENVIRONMENTS, environment, 'services');
      if (!existsSync(services)) {
        return [];
      }
      return readdirSync(services).map((service) => ({
        environment,
        service,
        file: join(services, service, 'base', 'terraform.tfvars'),
      }));
    });
  }
}

describe('one-off tasks', () => {
  it('declares in every environment exactly the one-off entrypoints its app ships', () => {
    const files = OneOffTasks.files();

    assert.ok(files.length > 0, 'the environments are read');
    assert.deepEqual(OneOffTasks.shipped('identity'), ['seed', 'signing-keys']);
    for (const { environment, service, file } of files) {
      assert.deepEqual(
        OneOffTasks.declared(file),
        OneOffTasks.shipped(service),
        `${environment}/${service}`,
      );
    }
  });
});
