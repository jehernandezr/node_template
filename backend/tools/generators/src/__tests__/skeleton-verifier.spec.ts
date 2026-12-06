import { SkeletonVerifier } from '../skeleton-verifier.ts';
import { GeneratorWorkspace } from './utils/index.ts';

describe('SkeletonVerifier', () => {
  it('finds the startup and configuration files of tasks identical to the service template', async () => {
    const workspace = new GeneratorWorkspace();
    await workspace.copyReference(SkeletonVerifier.COMPARED);

    await expect(workspace.verifier.differences()).resolves.toEqual([]);
  });

  it('reports a file of tasks that drifted from the template', async () => {
    const workspace = new GeneratorWorkspace();
    await workspace.copyReference(SkeletonVerifier.COMPARED);
    const http = `${GeneratorWorkspace.BACKEND}/apps/tasks/src/entrypoints/http.ts`;
    await workspace.backend.write(
      http,
      `${await workspace.backend.read(http)}// another startup\n`,
    );

    await expect(workspace.verifier.differences()).resolves.toEqual([
      'apps/tasks/src/entrypoints/http.ts',
    ]);
  });
});
