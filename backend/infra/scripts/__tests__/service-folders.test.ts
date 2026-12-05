import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ServiceName } from '../service-name.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const ENVIRONMENTS = join(
  resolve(ScriptRunner.scriptsDir, '../terraform'),
  'environments',
);
const SERVICE_FILES = [
  'terraform.tfvars',
  'backend.tfvars',
  'base/terraform.tfvars',
  'base/backend.tfvars',
];

/** The service folders of one environment, which the pipeline deploys in the order of their names. */
class ServiceFolders {
  dir: string;
  constructor(environment: string) {
    this.dir = join(ENVIRONMENTS, environment, 'services');
  }

  names() {
    return readdirSync(this.dir).filter((name) =>
      statSync(join(this.dir, name)).isDirectory(),
    );
  }

  declaredServiceNames(service: string): (string | undefined)[] {
    return ['terraform.tfvars', 'base/terraform.tfvars'].map(
      (file) =>
        /^service_name\s*=\s*"([^"]*)"/m.exec(
          readFileSync(join(this.dir, service, file), 'utf8'),
        )?.[1],
    );
  }
}

describe('service folders', () => {
  for (const environment of readdirSync(ENVIRONMENTS).filter((name) =>
    existsSync(join(ENVIRONMENTS, name, 'services')),
  )) {
    const folders = new ServiceFolders(environment);

    it(`every ${environment} service folder holds both stacks' values`, () => {
      for (const service of folders.names()) {
        for (const file of SERVICE_FILES) {
          assert.ok(
            existsSync(join(folders.dir, service, file)),
            `${environment}/services/${service} lacks ${file}`,
          );
        }
      }
    });

    it(`every ${environment} service_name is the snake_case form of its folder (ADR 0048)`, () => {
      for (const service of folders.names()) {
        for (const declared of folders.declaredServiceNames(service)) {
          assert.equal(
            declared,
            new ServiceName(service).terraform,
            `${environment}/services/${service}`,
          );
        }
      }
    });
  }
});
