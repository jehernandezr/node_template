import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AcceptInvitationUseCase } from './application/accept-invitation.use-case.ts';
import { InvitationsFacade } from './application/invitations.facade.ts';
import { InviteUserUseCase } from './application/invite-user.use-case.ts';
import { LocalInvitationsFacade } from './application/local-invitations.facade.ts';
import { ManageInvitationsUseCase } from './application/manage-invitations.use-case.ts';
import { InvitationRepository } from './ports/invitation.repository.ts';
import { InvitationEntity } from './adapters/entities/invitation.entity.ts';
import { TypeOrmInvitationRepository } from './adapters/typeorm-invitation.repository.ts';
import { InvitationsController } from './handlers/invitations.controller.ts';

import { AccessCoreModule } from '../access/access-core.module.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { ApiKeysModule } from '../api-keys/api-keys.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { invitationsShardMigrations } from './adapters/migrations/index.ts';
import { InvitationsTenantMoveManifest } from './adapters/invitations-tenant-move.manifest.ts';

/** Invitations to a tenant. */
@Module({
  imports: [
    AccessCoreModule,
    AlertsModule,
    ApiKeysModule,
    TenantsCoreModule,
    UsersCoreModule,
    PersistenceModule.forFeature({
      entities: [InvitationEntity],
    }),
  ],
  controllers: [InvitationsController],
  providers: [
    { provide: InvitationRepository, useClass: TypeOrmInvitationRepository },
    InviteUserUseCase,
    ManageInvitationsUseCase,
    AcceptInvitationUseCase,
    { provide: InvitationsFacade, useClass: LocalInvitationsFacade },
  ],
  exports: [InvitationsFacade],
})
export class InvitationsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = invitationsShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new InvitationsTenantMoveManifest();
}
