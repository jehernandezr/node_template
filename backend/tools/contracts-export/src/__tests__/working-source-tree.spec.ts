import { WorkingSourceTree } from '../working-source-tree.js';
import { InMemoryFileSystem } from './utils/in-memory-file-system.js';
import { FileSystem } from '../file-system.js';

class MissingFolders extends InMemoryFileSystem {
  override listDirectories(path: string): Promise<string[]> {
    return Promise.reject(new Error(`${path} does not exist`));
  }
}

describe('WorkingSourceTree', () => {
  const files: FileSystem = new InMemoryFileSystem({
    '/backend/libs/contracts/tasks/export/contract.json': '{}',
  });

  it('reads files relative to the backend folder and null for a missing one', async () => {
    const tree = new WorkingSourceTree(files, '/backend');

    await expect(
      tree.read('libs/contracts/tasks/export/contract.json'),
    ).resolves.toBe('{}');
    await expect(
      tree.read('infra/terraform/topology.json'),
    ).resolves.toBeNull();
    await expect(tree.listDirectories('libs/contracts')).resolves.toEqual([
      'tasks',
    ]);
  });

  it('lists a missing folder as empty', async () => {
    const tree = new WorkingSourceTree(new MissingFolders(), '/backend');

    await expect(tree.listDirectories('libs/contracts')).resolves.toEqual([]);
  });
});
