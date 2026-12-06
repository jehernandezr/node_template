import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { AcceptInvitationUseCase } from './application/accept-invitation.use-case.js';
import { InvitationsFacade } from './application/invitations.facade.js';
import { InviteUserUseCase } from './application/invite-user.use-case.js';
import { LocalInvitationsFacade } from './application/local-invitations.facade.js';
import { ManageInvitationsUseCase } from './application/manage-invitations.use-case.js';
import { InvitationRepository } from './ports/invitation.repository.js';
import { InvitationEntity } from './adapters/entities/invitation.entity.js';
import { TypeOrmInvitationRepository } from './adapters/typeorm-invitation.repository.js';
import { InvitationsController } from './handlers/invitations.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { invitationsShardMigrations } from './adapters/migrations/index.js';
import { InvitationsTenantMoveManifest } from './adapters/invitations-tenant-move.manifest.js';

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
