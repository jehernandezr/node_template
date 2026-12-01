import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
);
const INFRA = join(ROOT, 'backend', 'infra');
const COMPOSE = join(ROOT, 'backend', 'docker-compose.yml');
const SKIPPED = new Set(['__tests__', 'node_modules', '.terraform']);
const SCANNED = new Set([
  '.mjs',
  '.js',
  '.sh',
  '.py',
  '.yml',
  '.yaml',
  '.sql',
  '.tf',
]);
const TABLE = ['shard', 'instances'].join('_');
const WRITE = new RegExp(
  `\\b(INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+"?${TABLE}\\b`,
  'i',
);

/**
 * Every file of the infrastructure scripts, the compose files and the Terraform, outside the tests.
 * @param {string} folder Folder to walk.
 * @returns {string[]} Absolute paths.
 */
const files = (folder) =>
  readdirSync(folder).flatMap((entry) => {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) {
      return SKIPPED.has(entry) ? [] : files(path);
    }
    return SCANNED.has(extname(entry)) ? [path] : [];
  });

describe('shard registration', () => {
  it('is left to the migrate entry: no infrastructure script or compose file writes the shard directory', () => {
    const writers = [...files(INFRA), COMPOSE]
      .filter((path) => WRITE.test(readFileSync(path, 'utf8')))
      .map((path) => relative(ROOT, path));

    assert.deepEqual(writers, []);
  });

  it('catches a hand-written registration', () => {
    assert.ok(
      WRITE.test(`psql -c "INSERT INTO ${TABLE} (logical_shard) VALUES ('x')"`),
    );
    assert.ok(!WRITE.test('MIGRATE_SHARD_INSTANCES={"x_shard_0":"main"}'));
  });
});
