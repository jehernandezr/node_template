import { Module } from '@nestjs/common';
import { GetSessionAccessQuery } from './application/queries/get-session-access.query.js';
import { ListMembersByPermissionQuery } from './application/queries/list-members-by-permission.query.js';
import { ManageGroupsUseCase } from './application/use-cases/manage-groups.use-case.js';
import { ListMembersQuery } from './application/queries/list-members.query.js';
import { ManageRolesUseCase } from './application/use-cases/manage-roles.use-case.js';
import { AccessController } from './handlers/http/access.controller.js';
import { AccessInternalOperations } from './handlers/internal/access.internal-operations.js';
import { AccessProjectionConsumer } from './handlers/events/access-projection.consumer.js';
import { PermissionVersionsConsumer } from './handlers/events/permission-versions.consumer.js';

import { AccessCoreModule } from './access-core.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { accessShardMigrations } from './adapters/persistence/migrations/index.js';
import { AccessTenantMoveManifest } from './adapters/persistence/access-tenant-move.manifest.js';

/** Memberships, groups, roles, effective permissions and permission versions. */
@Module({
  imports: [AccessCoreModule, SessionsModule, UsersCoreModule],
  controllers: [AccessController],
  providers: [
    GetSessionAccessQuery,
    ListMembersQuery,
    ManageGroupsUseCase,
    ManageRolesUseCase,
    ListMembersByPermissionQuery,
    AccessInternalOperations,
    AccessProjectionConsumer,
    PermissionVersionsConsumer,
  ],
})
export class AccessModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = accessShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new AccessTenantMoveManifest();
}
