import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { TfvarsValues } from '../tfvars-values.mjs';

/** tfvars files written to a temporary folder. */
class TfvarsFiles {
  #dir = mkdtempSync(join(tmpdir(), 'tfvars-values-test-'));
  #count = 0;

  write(text) {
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

compute_enabled = false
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
      'compute_enabled',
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
      compute_enabled: false,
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
