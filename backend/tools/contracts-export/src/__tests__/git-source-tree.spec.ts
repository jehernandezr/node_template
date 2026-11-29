import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { GitRevisionTrees } from '../git-revision-trees.js';

describe('GitRevisionTrees', () => {
  let repository: string;
  let backend: string;

  function git(...args: string[]): string {
    return execFileSync('git', args, { cwd: repository, encoding: 'utf8' });
  }

  function write(path: string, text: string): void {
    mkdirSync(dirname(join(backend, path)), { recursive: true });
    writeFileSync(join(backend, path), text);
  }

  beforeEach(() => {
    repository = mkdtempSync(join(tmpdir(), 'git-source-tree-'));
    backend = join(repository, 'backend');
    git('init', '--quiet', '--initial-branch=main');
    git('config', 'user.email', 'tests@example.test');
    git('config', 'user.name', 'tests');
    write('libs/contracts/tasks/export/contract.json', '{"service":"tasks"}');
    write(
      'libs/contracts/billing/export/contract.json',
      '{"service":"billing"}',
    );
    write('libs/contracts/asyncapi.json', '{}');
    git('add', '.');
    git('commit', '--quiet', '-m', 'base');
    write('libs/contracts/tasks/export/contract.json', '{"service":"changed"}');
  });

  afterEach(() => {
    rmSync(repository, { recursive: true, force: true });
  });

  it('reads files of the revision, not of the working tree, from the backend folder', async () => {
    const tree = await new GitRevisionTrees(backend).at('main');

    await expect(
      tree.read('libs/contracts/tasks/export/contract.json'),
    ).resolves.toBe('{"service":"tasks"}');
    await expect(
      tree.read('libs/contracts/reports/export/contract.json'),
    ).resolves.toBeNull();
  });

  it('lists only the folders of a directory at the revision', async () => {
    const tree = await new GitRevisionTrees(backend).at('main');

    await expect(tree.listDirectories('libs/contracts')).resolves.toEqual([
      'billing',
      'tasks',
    ]);
  });

  it('rejects a revision git does not know', async () => {
    await expect(new GitRevisionTrees(backend).at('missing')).rejects.toThrow(
      'git does not know the revision missing',
    );
  });
});
