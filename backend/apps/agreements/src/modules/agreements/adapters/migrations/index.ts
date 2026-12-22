import type { MigrationClass } from '@platform/persistence';
import { CreateAgreementCatalog1797000100000 } from './1797000100000-CreateAgreementCatalog.ts';
import { CreateAcceptances1797000100001 } from './1797000100001-CreateAcceptances.ts';

/** Catalog migrations of the agreements module, in its `MigrationRange.Agreements` block. */
export const agreementsModuleCatalogMigrations: readonly MigrationClass[] = [
  CreateAgreementCatalog1797000100000,
];

/** Shard migrations of the agreements module, in its `MigrationRange.Agreements` block. */
export const agreementsModuleShardMigrations: readonly MigrationClass[] = [
  CreateAcceptances1797000100001,
];
