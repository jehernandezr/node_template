import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ScriptRunner } from './utils/script-runner.ts';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const REHEARSAL = /\brehearsal\//;

/** The files of a folder, not recursive, whose name passes the filter. */
const filesOf = (dir: string, keep: (name: string) => boolean): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => join(dir, entry.name));

describe('rehearsal boundary', () => {
  it('no pipeline script reaches into backend/infra/rehearsal', () => {
    const offenders = filesOf('backend/infra/scripts', (name) =>
      /\.(ts|sh|py)$/.test(name),
    ).filter((file) => REHEARSAL.test(readFileSync(join(ROOT, file), 'utf8')));

    assert.deepEqual(offenders, []);
  });

  it('the deploy workflows run nothing from backend/infra/rehearsal', () => {
    const offenders = ['deploy.yml', 'plan-pr.yml']
      .map((name) => join('.github/workflows', name))
      .filter((file) => REHEARSAL.test(readFileSync(join(ROOT, file), 'utf8')));

    assert.deepEqual(offenders, []);
  });
});
