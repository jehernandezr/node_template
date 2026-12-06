import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AccessFacade } from './application/access.facade.ts';
import { RefreshTenantAccessUseCase } from './application/refresh-tenant-access.use-case.ts';
import { AccessResolver } from './application/access-resolver.ts';
import { AccessVersionPublisher } from './application/access-version-publisher.ts';
import { ActorPermissions } from './application/actor-permissions.ts';
import { GrantCeiling } from './application/grant-ceiling.ts';
import { LocalAccessFacade } from './application/local-access.facade.ts';
import { MemberTombstones } from './ports/member-tombstones.ts';
import { TypeOrmMemberTombstones } from './adapters/typeorm-member-tombstones.ts';
import { ManageMembersUseCase } from './application/manage-members.use-case.ts';
import { TenantAccessSetup } from './application/tenant-access-setup.ts';
import { TenantAccessRepository } from './ports/tenant-access.repository.ts';
import { UserAccessRepository } from './ports/user-access.repository.ts';
import { GroupEntity } from './adapters/entities/group.entity.ts';
import { PlatformRoleAssignmentEntity } from './adapters/entities/platform-role-assignment.entity.ts';
import { RoleEntity } from './adapters/entities/role.entity.ts';
import { TenantAccessVersionEntity } from './adapters/entities/tenant-access-version.entity.ts';
import { TenantMemberEntity } from './adapters/entities/tenant-member.entity.ts';
import { UserTenantEntity } from './adapters/entities/user-tenant.entity.ts';
import { TypeOrmTenantAccessRepository } from './adapters/typeorm-tenant-access.repository.ts';
import { TypeOrmUserAccessRepository } from './adapters/typeorm-user-access.repository.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';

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
