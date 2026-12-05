import { GeneratorErrorReason } from '../generator-error.js';
import { GeneratorWorkspace } from './utils/index.js';

const MODULE_ROOT = 'apps/inventory/src/modules/stock-items';

describe('ModuleGenerator', () => {
  let workspace: GeneratorWorkspace;

  beforeEach(async () => {
    workspace = new GeneratorWorkspace();
    await workspace.services.generate('inventory');
  });

  it('creates the layers of the module with its facade and a fake of it', async () => {
    await workspace.modules.generate('inventory', 'stock-items');

    expect(workspace.backend.paths()).toEqual(
      expect.arrayContaining(
        [
          `${MODULE_ROOT}/index.ts`,
          `${MODULE_ROOT}/stock-items.module.ts`,
          `${MODULE_ROOT}/domain/ports/.gitkeep`,
          `${MODULE_ROOT}/application/use-cases/.gitkeep`,
          `${MODULE_ROOT}/application/queries/.gitkeep`,
          `${MODULE_ROOT}/application/stock-items.facade.ts`,
          `${MODULE_ROOT}/adapters/persistence/entities/.gitkeep`,
          `${MODULE_ROOT}/adapters/persistence/mappers/.gitkeep`,
          `${MODULE_ROOT}/adapters/persistence/migrations/index.ts`,
          `${MODULE_ROOT}/adapters/persistence/stock-items-tenant-move.manifest.ts`,
          `${MODULE_ROOT}/handlers/http/.gitkeep`,
          `${MODULE_ROOT}/handlers/internal/.gitkeep`,
          `${MODULE_ROOT}/handlers/events/.gitkeep`,
          `${MODULE_ROOT}/handlers/jobs/.gitkeep`,
          `${MODULE_ROOT}/__tests__/utils/fake-stock-items.facade.ts`,
        ].map((path) => `${GeneratorWorkspace.BACKEND}/${path}`),
      ),
    );
    await expect(
      workspace.file(
        `${MODULE_ROOT}/__tests__/utils/fake-stock-items.facade.ts`,
      ),
    ).resolves.toContain(
      'export class FakeStockItemsFacade extends StockItemsFacade {}',
    );
  });

  it('exports only the facade from the index, so loading a facade never loads the Nest module', async () => {
    await workspace.modules.generate('inventory', 'stock-items');

    await expect(workspace.file(`${MODULE_ROOT}/index.ts`)).resolves.toBe(
      "export { StockItemsFacade } from './application/stock-items.facade.js';\n",
    );
  });

  it('declares its shard migrations and its tenant move manifest on the module class', async () => {
    await workspace.modules.generate('inventory', 'stock-items');

    const module = await workspace.file(`${MODULE_ROOT}/stock-items.module.ts`);
    expect(module).toContain(
      'static readonly shardMigrations = stockItemsModuleShardMigrations;',
    );
    expect(module).toContain(
      'static readonly tenantMoveManifest = new StockItemsTenantMoveManifest();',
    );
  });

  it('registers the module, its manifest and its migrations in the service, keeping the markers', async () => {
    await workspace.modules.generate('inventory', 'stock-items');

    const root = await workspace.file(
      'apps/inventory/src/inventory-service.module.ts',
    );
    const definition = await workspace.file(
      'apps/inventory/src/inventory.service.ts',
    );
    const moduleImport =
      "import { StockItemsModule } from './modules/stock-items/stock-items.module.js';\n// generated:modules:imports";
    expect(root).toContain(moduleImport);
    expect(root).toContain('    StockItemsModule,\n    // generated:modules\n');
    expect(
      root.split(
        '        StockItemsModule.tenantMoveManifest,\n        // generated:modules:manifests',
      ),
    ).toHaveLength(3);
    expect(definition).toContain(moduleImport);
    expect(definition).toContain(
      '        ...StockItemsModule.shardMigrations,\n        // generated:modules',
    );
  });

  it('gives each new module the next block of migration timestamps', async () => {
    await workspace.modules.generate('inventory', 'stock-items');
    await workspace.modules.generate('inventory', 'suppliers');

    const ranges = await workspace.file(
      'apps/inventory/src/shared/constants/migration-ranges.constants.ts',
    );
    expect(ranges).toContain(
      '  StockItems = 1_797_000_100_000,\n  Suppliers = 1_797_000_200_000,\n  // generated:modules',
    );
  });

  it('refuses a service that does not exist', async () => {
    await expect(
      workspace.modules.generate('warehouse', 'stock-items'),
    ).rejects.toMatchObject({ reason: GeneratorErrorReason.MissingService });
  });

  it('writes nothing when the service lost a marker', async () => {
    const root = `${GeneratorWorkspace.BACKEND}/apps/inventory/src/inventory-service.module.ts`;
    await workspace.backend.write(
      root,
      '@Module({})\nexport class InventoryServiceModule {}\n',
    );
    const before = workspace.backend.paths();

    await expect(
      workspace.modules.generate('inventory', 'stock-items'),
    ).rejects.toMatchObject({ reason: GeneratorErrorReason.MissingMarker });
    expect(workspace.backend.paths()).toEqual(before);
  });

  it('adds the manifest to the tenant-moves module when the root module has no manifest list', async () => {
    const src = `${GeneratorWorkspace.BACKEND}/apps/inventory/src`;
    const rootModule = await workspace.file(
      'apps/inventory/src/inventory-service.module.ts',
    );
    await workspace.backend.write(
      `${src}/inventory-service.module.ts`,
      rootModule.replaceAll('        // generated:modules:manifests\n', ''),
    );
    await workspace.backend.write(
      `${src}/modules/tenant-moves/tenant-moves.module.ts`,
      '// generated:modules:imports\n\nconst MANIFESTS = [\n  // generated:modules:manifests\n];\n',
    );

    await workspace.modules.generate('inventory', 'stock-items');

    await expect(
      workspace.file(
        'apps/inventory/src/modules/tenant-moves/tenant-moves.module.ts',
      ),
    ).resolves.toContain(
      "import { StockItemsModule } from '../stock-items/stock-items.module.js';\n// generated:modules:imports",
    );
    await expect(
      workspace.file(
        'apps/inventory/src/modules/tenant-moves/tenant-moves.module.ts',
      ),
    ).resolves.toContain(
      'StockItemsModule.tenantMoveManifest,\n  // generated:modules:manifests',
    );
    await expect(
      workspace.file('apps/inventory/src/inventory-service.module.ts'),
    ).resolves.not.toContain('StockItemsModule.tenantMoveManifest');
  });

  it('refuses a module that already exists', async () => {
    await workspace.modules.generate('inventory', 'stock-items');

    await expect(
      workspace.modules.generate('inventory', 'stock-items'),
    ).rejects.toMatchObject({ reason: GeneratorErrorReason.AlreadyExists });
  });
});
