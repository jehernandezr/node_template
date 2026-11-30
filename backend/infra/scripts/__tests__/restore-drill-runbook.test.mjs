import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runbook = readFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    '..',
    '..',
    'docs',
    'runbooks',
    'restore-drill.md',
  ),
  'utf8',
);

describe('restore drill runbook', () => {
  it('gives the restored instance a managed master secret of its own before reading it', () => {
    const restore = runbook.indexOf(
      'aws rds restore-db-instance-to-point-in-time',
    );
    const manage = runbook.indexOf(
      'aws rds modify-db-instance --db-instance-identifier <name_prefix>-postgres-restore \\\n     --manage-master-user-password',
    );
    const read = runbook.indexOf('MasterUserSecret.SecretArn');

    assert.ok(restore >= 0 && manage > restore && read > manage);
    assert.doesNotMatch(
      runbook,
      /secret of the restored instance is the one of the source/,
    );
  });
});
