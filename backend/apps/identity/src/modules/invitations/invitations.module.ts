import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { AcceptInvitationUseCase } from './application/use-cases/accept-invitation.use-case.js';
import { InvitationsFacade } from './application/invitations.facade.js';
import { InviteUserUseCase } from './application/use-cases/invite-user.use-case.js';
import { LocalInvitationsFacade } from './application/local-invitations.facade.js';
import { ManageInvitationsUseCase } from './application/use-cases/manage-invitations.use-case.js';
import { InvitationRepository } from './domain/ports/invitation.repository.js';
import { InvitationEntity } from './adapters/persistence/entities/invitation.entity.js';
import { TypeOrmInvitationRepository } from './adapters/persistence/typeorm-invitation.repository.js';
import { InvitationsController } from './handlers/http/invitations.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { invitationsShardMigrations } from './adapters/persistence/migrations/index.js';
import { InvitationsTenantMoveManifest } from './adapters/persistence/invitations-tenant-move.manifest.js';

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
      sharding: { key: ShardKey.Tenant },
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
