import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const BACKEND = fileURLToPath(new URL('../../../', import.meta.url));
const TERRAFORM = join(BACKEND, 'infra', 'terraform');
const HEALTH_ROUTES = join(
  BACKEND,
  'libs',
  'platform',
  'service',
  'src',
  'nest',
  'health',
  'health-endpoints.controller.ts',
);

/** The health check paths a service stack sends to its load balancers and the routes its services serve. */
class HealthCheckPaths {
  /**
   * The paths the health controller of every service serves: `/<base>/<route>` for each route of HealthRoute.
   * @returns Paths.
   */
  static served(): string[] {
    const values = Object.fromEntries(
      [
        ...readFileSync(HEALTH_ROUTES, 'utf8').matchAll(
          /^\s*(\w+) = '([^']+)',$/gm,
        ),
      ].map(([, name, value]) => [name, value]),
    );
    return Object.entries(values)
      .filter(([name]) => name !== 'Base')
      .map(([, route]) => `/${values.Base}/${route}`);
  }

  /**
   * Every file of a folder, recursively.
   * @param dir Folder.
   * @returns Paths.
   */
  static files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? HealthCheckPaths.files(path)
        : [path];
    });
  }

  /**
   * The health check paths of the service stack: the defaults of its variables and the value each service tfvars
   * sets, by file.
   * @returns `file: path` entries.
   */
  static configured(): string[] {
    const variables = join(TERRAFORM, 'stacks', 'service', 'variables.tf');
    const services = HealthCheckPaths.files(
      join(TERRAFORM, 'environments'),
    ).filter(
      (path) =>
        path.includes(`${join('services', '')}`) && path.endsWith('.tfvars'),
    );
    return [
      ...[
        ...readFileSync(variables, 'utf8').matchAll(
          /health_check_path\s*=\s*optional\(string,\s*"([^"]+)"\)/g,
        ),
      ].map(([, path]) => `${relative(TERRAFORM, variables)}: ${path}`),
      ...services.flatMap((file) =>
        [
          ...readFileSync(file, 'utf8').matchAll(
            /health_check_path\s*=\s*"([^"]+)"/g,
          ),
        ].map(([, path]) => `${relative(TERRAFORM, file)}: ${path}`),
      ),
    ];
  }
}

describe('health check paths', () => {
  it('sends the load balancers of every service only to a route its health controller serves', () => {
    const served = HealthCheckPaths.served();
    const configured = HealthCheckPaths.configured();

    assert.deepEqual(served.sort(), ['/health/live', '/health/ready']);
    assert.ok(
      configured.length > 2,
      'the stack defaults and the service tfvars are read',
    );
    assert.deepEqual(
      configured.filter((entry) => !served.includes(entry.split(': ')[1])),
      [],
    );
  });
});
