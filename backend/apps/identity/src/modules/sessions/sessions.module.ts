import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { CreateSessionUseCase } from './application/use-cases/create-session.use-case.js';
import { FindSessionQuery } from './application/queries/find-session.query.js';
import { ListMySessionsQuery } from './application/queries/list-my-sessions.query.js';
import { LocalSessionsFacade } from './application/local-sessions.facade.js';
import { MarkMfaVerifiedUseCase } from './application/use-cases/mark-mfa-verified.use-case.js';
import { RefreshSessionUseCase } from './application/use-cases/refresh-session.use-case.js';
import { RevocationReplay } from './application/revocation-replay.js';
import { RevokeSessionsUseCase } from './application/use-cases/revoke-sessions.use-case.js';
import { SessionRevoker } from './application/session-revoker.js';
import { SessionTokenIssuer } from './application/session-token-issuer.js';
import { SessionsFacade } from './application/sessions.facade.js';
import { SignOutUseCase } from './application/use-cases/sign-out.use-case.js';
import { SwitchTenantUseCase } from './application/use-cases/switch-tenant.use-case.js';
import { SessionRepository } from './domain/ports/session.repository.js';
import { SessionEntity } from './adapters/persistence/entities/session.entity.js';
import { TypeOrmSessionRepository } from './adapters/persistence/typeorm-session.repository.js';
import { SessionsController } from './handlers/http/sessions.controller.js';
import { SessionsInternalOperations } from './handlers/internal/sessions.internal-operations.js';
import { SessionRevocationsConsumer } from './handlers/events/session-revocations.consumer.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';
import { TokensModule } from '../tokens/tokens.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { sessionsShardMigrations } from './adapters/persistence/migrations/index.js';
import { SessionsTenantMoveManifest } from './adapters/persistence/sessions-tenant-move.manifest.js';

/** Sessions, rotation, refresh, sign-out, revocation and tenant switch. */
@Module({
  imports: [
    AccessCoreModule,
    TenantsCoreModule,
    TokensModule,
    UsersCoreModule,
    PersistenceModule.forFeature({
      entities: [SessionEntity],
      sharding: { key: ShardKey.User },
    }),
  ],
  controllers: [SessionsController],
  providers: [
    { provide: SessionRepository, useClass: TypeOrmSessionRepository },
    SessionTokenIssuer,
    SessionRevoker,
    CreateSessionUseCase,
    RefreshSessionUseCase,
    SignOutUseCase,
    ListMySessionsQuery,
    FindSessionQuery,
    RevokeSessionsUseCase,
    SwitchTenantUseCase,
    MarkMfaVerifiedUseCase,
    RevocationReplay,
    { provide: SessionsFacade, useClass: LocalSessionsFacade },
    SessionsInternalOperations,
    SessionRevocationsConsumer,
  ],
  exports: [SessionsFacade],
})
export class SessionsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = sessionsShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new SessionsTenantMoveManifest();
}
