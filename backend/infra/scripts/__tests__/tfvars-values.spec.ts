import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import { TfvarsValues } from '../tfvars-values.ts';
import { ScriptRunner } from './utils/script-runner.ts';

/** tfvars files written to a temporary folder. */
class TfvarsFiles {
  #dir = mkdtempSync(join(tmpdir(), 'tfvars-values-test-'));
  #count = 0;

  write(text: string): string {
    const file = join(this.#dir, `${this.#count++}.tfvars`);
    writeFileSync(file, text);
    return file;
  }

  remove() {
    rmSync(this.#dir, { recursive: true, force: true });
  }
}

const SAMPLE = `service_name = "fixture-mixed"

api = {
  runtime        = "fargate" # lambda
  route_prefixes = ["/v1/{x}", "/v1/$\${y}"]
  nested = {
    runtime = "lambda"
  }
  closing = "}"
}

workers = {}

# consumers = {
#   mail = {}
# }

observability_enabled = false
`;

describe('TfvarsValues', () => {
  const files = new TfvarsFiles();
  const values = new TfvarsValues();
  after(() => files.remove());

  it('reads strings, lists, booleans and nested blocks as Terraform parses them', () => {
    const read = values.read(files.write(SAMPLE), [
      'service_name',
      'api',
      'workers',
      'observability_enabled',
    ]);

    assert.deepEqual(read, {
      service_name: 'fixture-mixed',
      api: {
        runtime: 'fargate',
        route_prefixes: ['/v1/{x}', '/v1/${y}'],
        nested: { runtime: 'lambda' },
        closing: '}',
      },
      workers: {},
      observability_enabled: false,
    });
  });

  it('reads a commented-out or missing assignment as null', () => {
    const read = values.read(files.write(SAMPLE), ['consumers', 'missing']);

    assert.deepEqual(read, { consumers: null, missing: null });
  });

  it('keeps quoted entry names with dashes', () => {
    const read = values.read(
      files.write(
        'workers = {\n  "access-projection" = { queue = "identity-access-projection" }\n}\n',
      ),
      ['workers'],
    );

    assert.deepEqual(read.workers, {
      'access-projection': { queue: 'identity-access-projection' },
    });
  });

  it('fails on a file Terraform cannot parse', () => {
    const file = files.write('api = {\n  runtime = "fargate"\n');

    assert.throws(() => values.read(file, ['api']), /could not read/);
  });

  it('rejects a name that is not a variable name', () => {
    assert.throws(
      () => values.read(files.write(''), ['api', 'x = 1']),
      /Not variable names: x = 1/,
    );
  });
});

describe('tfvars readers', () => {
  const modules = readdirSync(ScriptRunner.scriptsDir, {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => file !== fileURLToPath(import.meta.url));

  it('leave HCL to Terraform: no hand-written tfvars block reader comes back', () => {
    assert.ok(
      !existsSync(join(ScriptRunner.scriptsDir, 'tfvars-block-reader.ts')),
    );
    assert.deepEqual(
      modules.filter((file) =>
        /TfvarsBlockReader|tfvars-block-reader/.test(
          readFileSync(file, 'utf8'),
        ),
      ),
      [],
    );
  });
});
