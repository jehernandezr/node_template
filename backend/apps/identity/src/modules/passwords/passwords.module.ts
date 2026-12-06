import { Module } from '@nestjs/common';
import { ChangePasswordUseCase } from './application/change-password.use-case.ts';
import { ConfirmPasswordResetUseCase } from './application/confirm-password-reset.use-case.ts';
import { PurgePasswordResetsJob } from './handlers/purge-password-resets.job.ts';
import { PurgePasswordResetsUseCase } from './application/purge-password-resets.use-case.ts';
import { RequestPasswordResetUseCase } from './application/request-password-reset.use-case.ts';
import { SendPasswordResetUseCase } from './application/send-password-reset.use-case.ts';
import { PasswordResetTokens } from './application/password-reset-tokens.ts';
import { PasswordResetsConsumer } from './handlers/password-resets.consumer.ts';
import { PasswordsController } from './handlers/passwords.controller.ts';

import { PasswordsCoreModule } from './passwords-core.module.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { passwordsShardMigrations } from './adapters/migrations/index.ts';
import { PasswordsTenantMoveManifest } from './adapters/passwords-tenant-move.manifest.ts';

/** Passwords: hash, policy, change and reset. */
@Module({
  imports: [
    PasswordsCoreModule,
    AlertsModule,
    MfaModule,
    SessionsModule,
    UsersCoreModule,
  ],
  controllers: [PasswordsController],
  providers: [
    PurgePasswordResetsJob,
    PurgePasswordResetsUseCase,
    PasswordResetTokens,
    ChangePasswordUseCase,
    RequestPasswordResetUseCase,
    SendPasswordResetUseCase,
    PasswordResetsConsumer,
    ConfirmPasswordResetUseCase,
  ],
})
export class PasswordsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = passwordsShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new PasswordsTenantMoveManifest();
}
