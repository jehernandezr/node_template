import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { AccessFacade } from './application/access.facade.js';
import { RefreshTenantAccessUseCase } from './application/use-cases/refresh-tenant-access.use-case.js';
import { AccessResolver } from './application/access-resolver.js';
import { AccessVersionPublisher } from './application/access-version-publisher.js';
import { ActorPermissions } from './application/actor-permissions.js';
import { GrantCeiling } from './application/grant-ceiling.js';
import { LocalAccessFacade } from './application/local-access.facade.js';
import { MemberTombstones } from './domain/ports/member-tombstones.js';
import { TypeOrmMemberTombstones } from './adapters/persistence/typeorm-member-tombstones.js';
import { ManageMembersUseCase } from './application/use-cases/manage-members.use-case.js';
import { TenantAccessSetup } from './application/tenant-access-setup.js';
import { TenantAccessRepository } from './domain/ports/tenant-access.repository.js';
import { UserAccessRepository } from './domain/ports/user-access.repository.js';
import { GroupEntity } from './adapters/persistence/entities/group.entity.js';
import { PlatformRoleAssignmentEntity } from './adapters/persistence/entities/platform-role-assignment.entity.js';
import { RoleEntity } from './adapters/persistence/entities/role.entity.js';
import { TenantAccessVersionEntity } from './adapters/persistence/entities/tenant-access-version.entity.js';
import { TenantMemberEntity } from './adapters/persistence/entities/tenant-member.entity.js';
import { UserTenantEntity } from './adapters/persistence/entities/user-tenant.entity.js';
import { TypeOrmTenantAccessRepository } from './adapters/persistence/typeorm-tenant-access.repository.js';
import { TypeOrmUserAccessRepository } from './adapters/persistence/typeorm-user-access.repository.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';

/**
 * The part of `Access` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    TenantsCoreModule,
    PersistenceModule.forFeature({
      entities: [
        TenantMemberEntity,
        GroupEntity,
        RoleEntity,
        TenantAccessVersionEntity,
        UserTenantEntity,
        PlatformRoleAssignmentEntity,
      ],
      sharding: { key: ShardKey.Tenant },
    }),
  ],
  providers: [
    {
      provide: TenantAccessRepository,
      useClass: TypeOrmTenantAccessRepository,
    },
    { provide: UserAccessRepository, useClass: TypeOrmUserAccessRepository },
    { provide: MemberTombstones, useClass: TypeOrmMemberTombstones },
    AccessResolver,
    AccessVersionPublisher,
    TenantAccessSetup,
    ManageMembersUseCase,
    ActorPermissions,
    GrantCeiling,
    RefreshTenantAccessUseCase,
    { provide: AccessFacade, useClass: LocalAccessFacade },
  ],
  exports: [
    TenantAccessRepository,
    UserAccessRepository,
    MemberTombstones,
    AccessResolver,
    AccessVersionPublisher,
    TenantAccessSetup,
    ManageMembersUseCase,
    ActorPermissions,
    GrantCeiling,
    RefreshTenantAccessUseCase,
    AccessFacade,
  ],
})
export class AccessCoreModule {}
