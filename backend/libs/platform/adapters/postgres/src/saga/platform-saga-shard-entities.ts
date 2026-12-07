import type { EntityClass, MigrationClass } from '@platform/persistence';
import { SagaInstanceEntity } from './saga-instance.entity.ts';
import { SagaStepLogEntity } from './saga-step-log.entity.ts';
import { SagaDirectoryEntity } from './saga-directory.entity.ts';
import { CreateSagaDirectory1795000000101 } from './migrations/catalog/1795000000101-create-saga-directory.migration.ts';
import { CreateSagaSchema1795000000001 } from './migrations/1795000000001-create-saga-schema.migration.ts';
import { EnableSagaRowSecurity1795000000002 } from './migrations/1795000000002-enable-saga-row-security.migration.ts';
import { AddSagaStepCallId1795000000003 } from './migrations/1795000000003-add-saga-step-call-id.migration.ts';
import { BackfillSagaStepCallId1795000000004 } from './migrations/1795000000004-backfill-saga-step-call-id.migration.ts';
import { ContractSagaStepCallId1795000000005 } from './migrations/1795000000005-contract-saga-step-call-id.migration.ts';

/** Saga log entities, which the app adds to those of `platformShardEntities`. */
export const platformSagaShardEntities: readonly EntityClass[] = [
  SagaInstanceEntity,
  SagaStepLogEntity,
];

/**
 * Saga log migrations for each shard, which the app adds to those
 * of `platformShardMigrations`. They use the timestamp range 1795000000000 to
 * 1795000999999, reserved for sagas.
 */
export const platformSagaShardMigrations: readonly MigrationClass[] = [
  CreateSagaSchema1795000000001,
  EnableSagaRowSecurity1795000000002,
  AddSagaStepCallId1795000000003,
  BackfillSagaStepCallId1795000000004,
  ContractSagaStepCallId1795000000005,
];

/** Catalog entity of the saga directory, which the app adds to those of `platformCatalogEntities`. */
export const platformSagaCatalogEntities: readonly EntityClass[] = [
  SagaDirectoryEntity,
];

/** Catalog migrations of the saga directory, in the saga timestamp range. */
export const platformSagaCatalogMigrations: readonly MigrationClass[] = [
  CreateSagaDirectory1795000000101,
];
