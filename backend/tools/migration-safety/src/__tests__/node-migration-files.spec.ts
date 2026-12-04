import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NodeMigrationFiles } from '../node-migration-files.js';

describe('NodeMigrationFiles', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'migration-files-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  function write(path: string, text = 'export class M {}'): void {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }

  it('lists the TypeScript files inside migrations folders, sorted, without tests or dependencies', async () => {
    write('apps/tasks/src/persistence/migrations/2-B.ts', 'b');
    write('apps/tasks/src/persistence/migrations/shard/1-A.ts', 'a');
    write('apps/tasks/src/persistence/migrations/notes.md');
    write('apps/tasks/src/persistence/migrations/__tests__/m.spec.ts');
    write('apps/tasks/src/persistence/entities/task.entity.ts');
    write('libs/x/node_modules/pkg/migrations/m.ts');

    const sources = await new NodeMigrationFiles().under([
      join(root, 'apps'),
      join(root, 'libs'),
    ]);

    expect(sources).toEqual([
      {
        path: join(root, 'apps/tasks/src/persistence/migrations/2-B.ts'),
        text: 'b',
      },
      {
        path: join(root, 'apps/tasks/src/persistence/migrations/shard/1-A.ts'),
        text: 'a',
      },
    ]);
  });

  it('also lists a migration outside a migrations folder by its class shape', async () => {
    write(
      'tools/smoke/src/orders/create-orders.migration.ts',
      'export class CreateOrders1 implements MigrationInterface {}',
    );
    write('tools/smoke/src/orders/order.entity.ts', 'export class Order {}');

    const sources = await new NodeMigrationFiles().under([join(root, 'tools')]);

    expect(sources.map(({ path }) => path)).toEqual([
      join(root, 'tools/smoke/src/orders/create-orders.migration.ts'),
    ]);
  });
});
