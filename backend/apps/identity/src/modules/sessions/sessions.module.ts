import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CreateSessionUseCase } from './application/create-session.use-case.ts';
import { FindSessionUseCase } from './application/find-session.use-case.ts';
import { ListMySessionsUseCase } from './application/list-my-sessions.use-case.ts';
import { LocalSessionsFacade } from './application/local-sessions.facade.ts';
import { MarkMfaVerifiedUseCase } from './application/mark-mfa-verified.use-case.ts';
import { RefreshSessionUseCase } from './application/refresh-session.use-case.ts';
import { RevocationReplay } from './application/revocation-replay.ts';
import { RevokeSessionsUseCase } from './application/revoke-sessions.use-case.ts';
import { SessionRevoker } from './application/session-revoker.ts';
import { SessionTokenIssuer } from './application/session-token-issuer.ts';
import { SessionsFacade } from './application/sessions.facade.ts';
import { SignOutUseCase } from './application/sign-out.use-case.ts';
import { SwitchTenantUseCase } from './application/switch-tenant.use-case.ts';
import { SessionRepository } from './ports/session.repository.ts';
import { SessionEntity } from './adapters/entities/session.entity.ts';
import { TypeOrmSessionRepository } from './adapters/typeorm-session.repository.ts';
import { SessionsController } from './handlers/sessions.controller.ts';
import { SessionsInternalHandler } from './handlers/sessions.internal.ts';
import { SessionRevocationsConsumer } from './handlers/session-revocations.consumer.ts';

import { AccessCoreModule } from '../access/access-core.module.ts';
import { CustomersCoreModule } from '../customers/customers-core.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import { TokensModule } from '../tokens/tokens.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { sessionsShardMigrations } from './adapters/migrations/index.ts';
import { SessionsTenantMoveManifest } from './adapters/sessions-tenant-move.manifest.ts';

/** Sessions, rotation, refresh, sign-out, revocation and tenant switch. */
@Module({
  imports: [
    AccessCoreModule,
    CustomersCoreModule,
    TenantsCoreModule,
    TokensModule,
    UsersCoreModule,
    PersistenceModule.forFeature({
      entities: [SessionEntity],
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
    ListMySessionsUseCase,
    FindSessionUseCase,
    RevokeSessionsUseCase,
    SwitchTenantUseCase,
    MarkMfaVerifiedUseCase,
    RevocationReplay,
    { provide: SessionsFacade, useClass: LocalSessionsFacade },
    SessionsInternalHandler,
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
