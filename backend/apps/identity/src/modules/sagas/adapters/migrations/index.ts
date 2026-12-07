import type { MigrationClass } from '@platform/persistence';
import { CreateIdentitySagas1795001200000 } from './1795001200000-CreateIdentitySagas.ts';
import { CopyIdentitySagasToSagaDirectory1795001200001 } from './1795001200001-CopyIdentitySagasToSagaDirectory.ts';
import { DropIdentitySagas1795001200002 } from './1795001200002-DropIdentitySagas.ts';

export const sagasCatalogMigrations: readonly MigrationClass[] = [
  CreateIdentitySagas1795001200000,
  CopyIdentitySagasToSagaDirectory1795001200001,
  DropIdentitySagas1795001200002,
];
