import { Module } from '@nestjs/common';
import { ManagePasskeysUseCase } from './application/use-cases/manage-passkeys.use-case.js';
import { PasskeyAuthenticationUseCase } from './application/use-cases/passkey-authentication.use-case.js';
import { PasskeysController } from './handlers/http/passkeys.controller.js';

import { PasskeysCoreModule } from './passkeys-core.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';

/** WebAuthn: registration, passwordless sign-in, second factor and step-up. */
@Module({
  imports: [
    PasskeysCoreModule,
    DevicesCoreModule,
    MfaModule,
    SessionsModule,
    UsersCoreModule,
  ],
  controllers: [PasskeysController],
  providers: [ManagePasskeysUseCase, PasskeyAuthenticationUseCase],
})
export class PasskeysModule {}
