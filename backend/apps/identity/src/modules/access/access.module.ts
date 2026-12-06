import { Module } from '@nestjs/common';
import { GetSessionAccessUseCase } from './application/use-cases/get-session-access.use-case.js';
import { ListMembersByPermissionUseCase } from './application/use-cases/list-members-by-permission.use-case.js';
import { ManageGroupsUseCase } from './application/use-cases/manage-groups.use-case.js';
import { ListMembersUseCase } from './application/use-cases/list-members.use-case.js';
import { ManageRolesUseCase } from './application/use-cases/manage-roles.use-case.js';
import { AccessController } from './handlers/access.controller.js';
import { AccessInternalHandler } from './handlers/access.internal.js';
import { AccessProjectionConsumer } from './handlers/access-projection.consumer.js';
import { PermissionVersionsConsumer } from './handlers/permission-versions.consumer.js';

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
    GetSessionAccessUseCase,
    ListMembersUseCase,
    ManageGroupsUseCase,
    ManageRolesUseCase,
    ListMembersByPermissionUseCase,
    AccessInternalHandler,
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
