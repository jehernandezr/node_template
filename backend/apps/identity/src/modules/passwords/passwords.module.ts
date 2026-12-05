import { Module } from '@nestjs/common';
import { ChangePasswordUseCase } from './application/use-cases/change-password.use-case.js';
import { ConfirmPasswordResetUseCase } from './application/use-cases/confirm-password-reset.use-case.js';
import { PurgePasswordResetsJob } from './handlers/jobs/purge-password-resets.job.js';
import { PurgePasswordResetsUseCase } from './application/use-cases/purge-password-resets.use-case.js';
import { RequestPasswordResetUseCase } from './application/use-cases/request-password-reset.use-case.js';
import { SendPasswordResetUseCase } from './application/use-cases/send-password-reset.use-case.js';
import { PasswordResetTokens } from './application/password-reset-tokens.js';
import { PasswordResetsConsumer } from './handlers/events/password-resets.consumer.js';
import { PasswordsController } from './handlers/http/passwords.controller.js';

import { PasswordsCoreModule } from './passwords-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';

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
export class PasswordsModule {}
