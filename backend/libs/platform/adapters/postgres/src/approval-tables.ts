import type { EntityClass, MigrationClass } from '@platform/persistence';
import { ApprovalRequestEntity } from './entities/approval-request.entity.ts';
import { CreateApprovalRequests1794800001301 } from './migrations/approvals/1794800001301-CreateApprovalRequests.ts';

/**
 * The shard tables of `TypeOrmApprovalRequests`, for a service that asks for approvals: it registers the entities in
 * its feature, runs the migrations with its shard migrations and moves the tables with its tenants.
 */
export class ApprovalTables {
  /** Entities of the approval requests. */
  static readonly entities: readonly EntityClass[] = [ApprovalRequestEntity];

  /** Shard migrations of the approval requests, in timestamp order. */
  static readonly shardMigrations: readonly MigrationClass[] = [
    CreateApprovalRequests1794800001301,
  ];

  /** Tables of the approval requests with a `tenant_id` column. */
  static readonly tables: readonly string[] = ['approval_requests'];
}
