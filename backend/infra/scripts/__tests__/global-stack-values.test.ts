import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const ENVIRONMENTS = join(
  resolve(ScriptRunner.scriptsDir, '../terraform'),
  'environments',
);

/** A top-level string or string list of one tfvars file, read with a pattern: enough for these flat files. */
class FlatTfvars {
  text: string;
  constructor(file: string) {
    this.text = readFileSync(file, 'utf8');
  }

  string(key: string) {
    return new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm').exec(this.text)?.[1];
  }

  strings(key: string) {
    const list =
      new RegExp(`^${key}\\s*=\\s*\\[([^\\]]*)\\]`, 'm').exec(this.text)?.[1] ??
      '';
    return [...list.matchAll(/"([^"]+)"/g)].map(([, value]) => value);
  }
}

/** The values of one environment's global stack. */
class GlobalStackValues {
  common: FlatTfvars;
  values: FlatTfvars;
  backend: FlatTfvars;
  constructor(environment: string) {
    const dir = join(ENVIRONMENTS, environment, 'global');
    this.backend = new FlatTfvars(join(dir, 'backend.tfvars'));
    this.values = new FlatTfvars(join(dir, 'terraform.tfvars'));
    this.common = new FlatTfvars(
      join(ENVIRONMENTS, environment, 'common.tfvars'),
    );
  }

  services() {
    return this.values.strings('services');
  }
}

/** The services of one environment whose service stack runs real time. */
class RealtimeServices {
  dir: string;
  constructor(environment: string) {
    this.dir = join(ENVIRONMENTS, environment, 'services');
  }

  services() {
    return readdirSync(this.dir).filter((service) => {
      const file = join(this.dir, service, 'terraform.tfvars');
      return (
        existsSync(file) &&
        /^realtime\s*=\s*\{/m.test(readFileSync(file, 'utf8'))
      );
    });
  }
}

/** The services the platform stack of one environment gives a VPC Lattice service. */
class PlatformStackServices {
  text: string;
  constructor(environment: string) {
    this.text = readFileSync(
      join(ENVIRONMENTS, environment, 'platform', 'terraform.tfvars'),
      'utf8',
    );
  }

  services() {
    const list = /^services\s*=\s*\[([^\]]*)\]/m.exec(this.text)?.[1] ?? '';
    return [...list.matchAll(/"([^"]+)"/g)].map(([, service]) => service);
  }
}

describe('platform stack values', () => {
  for (const environment of ['dev', 'staging', 'prod']) {
    it(`gives every service of ${environment} a VPC Lattice service`, () => {
      const services = readdirSync(join(ENVIRONMENTS, environment, 'services'));

      assert.deepEqual(
        new PlatformStackServices(environment).services().sort(),
        services.sort(),
      );
    });
  }
});

describe('global stack values', () => {
  for (const environment of ['dev', 'staging', 'prod']) {
    const global = new GlobalStackValues(environment);

    it(`gives every service of ${environment} an ECR repository`, () => {
      const services = readdirSync(join(ENVIRONMENTS, environment, 'services'));

      assert.deepEqual(global.services().sort(), services.sort());
    });

    it(`hides from pull request plans the state of every ${environment} service with real time`, () => {
      assert.deepEqual(
        global.values.strings('realtime_services').sort(),
        new RealtimeServices(environment).services().sort(),
      );
    });

    it(`keeps the ${environment} global state under global/ in the bucket of the account`, () => {
      assert.equal(global.backend.string('key'), 'global/terraform.tfstate');
      assert.equal(
        global.backend.string('bucket'),
        global.values.string('state_bucket'),
      );
      assert.equal(global.common.string('environment'), environment);
    });
  }
});
