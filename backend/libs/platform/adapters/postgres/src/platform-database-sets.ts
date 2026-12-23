import { UserErasureEntity } from './entities/user-erasure.entity.ts';
import { CreateUserErasures1794800001007 } from './migrations/shard/1794800001007-CreateUserErasures.ts';
import {
  PlatformPersistenceMigrations,
  TenantWriteFenceEntity,
  type EntityClass,
  type MigrationClass,
} from '@platform/persistence';
import { CreatePlatformCatalogTables1794800001101 } from './migrations/catalog/1794800001101-CreatePlatformCatalogTables.ts';
import { CreateCatalogIdempotencyKeys1794800001102 } from './migrations/catalog/1794800001102-CreateCatalogIdempotencyKeys.ts';
import { AddCatalogIdempotencyKeyTenant1794800001103 } from './migrations/catalog/1794800001103-AddCatalogIdempotencyKeyTenant.ts';
import { CreateJobRuns1794800001104 } from './migrations/catalog/1794800001104-CreateJobRuns.ts';
import { CreateOneOffJobs1794800001105 } from './migrations/catalog/1794800001105-CreateOneOffJobs.ts';
import { OneOffJobEntity } from './entities/one-off-job.entity.ts';
import { CreateFeatureFlags1794800001106 } from './migrations/catalog/1794800001106-CreateFeatureFlags.ts';
import { FeatureFlagEntity } from './entities/feature-flag.entity.ts';
import { CreateLongJobs1794800001107 } from './migrations/catalog/1794800001107-CreateLongJobs.ts';
import { AddLongJobPlacement1794800001108 } from './migrations/catalog/1794800001108-AddLongJobPlacement.ts';
import { LongJobEntity } from './entities/long-job.entity.ts';
import { ReconciliationExceptionEntity } from './entities/reconciliation-exception.entity.ts';
import { CreateReconciliationExceptions1794800001109 } from './migrations/catalog/1794800001109-CreateReconciliationExceptions.ts';
import { JobRunEntity } from './entities/job-run.entity.ts';
import { CreatePlatformShardTables1794800001001 } from './migrations/shard/1794800001001-CreatePlatformShardTables.ts';
import { CreateTenantWriteFences1794800001002 } from './migrations/shard/1794800001002-CreateTenantWriteFences.ts';
import { CreateTenantMoveCheckpoints1794800001003 } from './migrations/shard/1794800001003-CreateTenantMoveCheckpoints.ts';
import { AddIdempotencyKeyTenant1794800001004 } from './migrations/shard/1794800001004-AddIdempotencyKeyTenant.ts';
import { AddProcessedMessageTenant1794800001005 } from './migrations/shard/1794800001005-AddProcessedMessageTenant.ts';
import { AddTenantMoveCheckpointPruning1794800001006 } from './migrations/shard/1794800001006-AddTenantMoveCheckpointPruning.ts';
import { IdempotencyKeyEntity } from './entities/idempotency-key.entity.ts';
import { OutboxEntity } from './entities/outbox.entity.ts';
import { ProcessedMessageEntity } from './entities/processed-message.entity.ts';
import { ShardDirectoryEntity } from './entities/shard-directory.entity.ts';
import { ShardInstanceEntity } from './entities/shard-instance.entity.ts';
import { ShardKeyEntity } from './entities/shard-key.entity.ts';
import { ShardLockEntity } from './entities/shard-lock.entity.ts';
import { TenantMoveCheckpointEntity } from './entities/tenant-move-checkpoint.entity.ts';

/** Entities of the platform tables that live in each shard database. The app adds them to its own. */
export const platformShardEntities: readonly EntityClass[] = [
  OutboxEntity,
  ProcessedMessageEntity,
  IdempotencyKeyEntity,
  TenantWriteFenceEntity,
  TenantMoveCheckpointEntity,
  UserErasureEntity,
];

/**
 * Entities of the platform tables that live in the global catalog. `idempotency_keys` is also
 * here, since the internal RPCs of a service choose their shard from the tenant their entry opens.
 */
export const platformCatalogEntities: readonly EntityClass[] = [
  ShardDirectoryEntity,
  ShardInstanceEntity,
  ShardLockEntity,
  ShardKeyEntity,
  IdempotencyKeyEntity,
  JobRunEntity,
  OneOffJobEntity,
  FeatureFlagEntity,
  LongJobEntity,
  ReconciliationExceptionEntity,
];

/** Migrations of each shard: the functions and `audit_log` of `@platform/persistence` and the platform tables. */
export const platformShardMigrations: readonly MigrationClass[] = [
  ...PlatformPersistenceMigrations.shard,
  CreatePlatformShardTables1794800001001,
  CreateTenantWriteFences1794800001002,
  CreateTenantMoveCheckpoints1794800001003,
  AddIdempotencyKeyTenant1794800001004,
  AddProcessedMessageTenant1794800001005,
  AddTenantMoveCheckpointPruning1794800001006,
  CreateUserErasures1794800001007,
];

/** Migrations of the global catalog. */
export const platformCatalogMigrations: readonly MigrationClass[] = [
  CreatePlatformCatalogTables1794800001101,
  CreateCatalogIdempotencyKeys1794800001102,
  AddCatalogIdempotencyKeyTenant1794800001103,
  CreateJobRuns1794800001104,
  CreateOneOffJobs1794800001105,
  CreateFeatureFlags1794800001106,
  CreateLongJobs1794800001107,
  AddLongJobPlacement1794800001108,
  CreateReconciliationExceptions1794800001109,
];
