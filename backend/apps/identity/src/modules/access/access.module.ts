import { Module } from '@nestjs/common';
import { GetSessionAccessUseCase } from './application/get-session-access.use-case.ts';
import { ListMembersByPermissionUseCase } from './application/list-members-by-permission.use-case.ts';
import { ManageGroupsUseCase } from './application/manage-groups.use-case.ts';
import { ListMembersUseCase } from './application/list-members.use-case.ts';
import { ManageRolesUseCase } from './application/manage-roles.use-case.ts';
import { AccessController } from './handlers/access.controller.ts';
import { AccessInternalHandler } from './handlers/access.internal.ts';
import { AccessProjectionConsumer } from './handlers/access-projection.consumer.ts';
import { PermissionVersionsConsumer } from './handlers/permission-versions.consumer.ts';

import { AccessCoreModule } from './access-core.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { accessShardMigrations } from './adapters/migrations/index.ts';
import { AccessTenantMoveManifest } from './adapters/access-tenant-move.manifest.ts';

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
