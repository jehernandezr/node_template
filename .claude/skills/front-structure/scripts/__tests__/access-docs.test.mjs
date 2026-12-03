import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { AccessDocs } from '../access-docs.mjs';

const ROOT = fileURLToPath(new URL('../../../../..', import.meta.url));
const ACCESS = [
  'abstract final class TasksAccess {',
  '  static final AccessRule read = AccessRule.permissions([Permission.tasksRead]);',
  '}',
].join('\n');

describe('AccessDocs', () => {
  const repo = { root: '' };

  const write = (path, text) => {
    const file = join(repo.root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };

  beforeEach(() => {
    repo.root = mkdtempSync(join(tmpdir(), 'access-docs-'));
    write(
      'front/microfrontends/tasks/lib/src/shared/constants/tasks_access.dart',
      ACCESS,
    );
  });

  afterEach(() => {
    rmSync(repo.root, { recursive: true, force: true });
  });

  it('accepts a doc that names a declared member', () => {
    write('docs/ARCHITECTURE.md', '  access: TasksAccess.read,\n');
    assert.deepEqual(new AccessDocs(repo.root).problems(), []);
  });

  it('rejects a member the access class does not declare', () => {
    write(
      'front/microfrontends/tasks/README.md',
      'Guarded by `TasksAccess.write`.\n',
    );
    assert.deepEqual(new AccessDocs(repo.root).problems(), [
      'front/microfrontends/tasks/README.md: TasksAccess.write is not a declared access rule',
    ]);
  });

  it('rejects a top-level rule name in the manifest snippet and in code spans', () => {
    write(
      'docs/ARCHITECTURE.md',
      '  access: tasksReadRule,\nAsks when `accountStepUpRule` fails.\n',
    );
    assert.deepEqual(new AccessDocs(repo.root).problems(), [
      'docs/ARCHITECTURE.md: tasksReadRule names a top-level rule; use <Name>Access.<member>',
      'docs/ARCHITECTURE.md: accountStepUpRule names a top-level rule; use <Name>Access.<member>',
    ]);
  });

  it('finds no stale access rule in the docs of the repository', () => {
    assert.deepEqual(new AccessDocs(ROOT).problems(), []);
  });
});
