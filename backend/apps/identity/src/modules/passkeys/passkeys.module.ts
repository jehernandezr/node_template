import { Module } from '@nestjs/common';
import { ManagePasskeysUseCase } from './application/use-cases/manage-passkeys.use-case.js';
import { PasskeyAuthenticationUseCase } from './application/use-cases/passkey-authentication.use-case.js';
import { PasskeysController } from './handlers/http/passkeys.controller.js';

import { PasskeysCoreModule } from './passkeys-core.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import {
  passkeysShardMigrations,
  passkeysCatalogMigrations,
} from './adapters/persistence/migrations/index.js';
import { PasskeysTenantMoveManifest } from './adapters/persistence/passkeys-tenant-move.manifest.js';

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
export class PasskeysModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = passkeysShardMigrations;

  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = passkeysCatalogMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new PasskeysTenantMoveManifest();
}
