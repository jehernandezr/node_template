import { Module } from '@nestjs/common';
import { ManagePasskeysUseCase } from './application/manage-passkeys.use-case.ts';
import { PasskeyAuthenticationUseCase } from './application/passkey-authentication.use-case.ts';
import { PasskeysController } from './handlers/passkeys.controller.ts';

import { PasskeysCoreModule } from './passkeys-core.module.ts';
import { DevicesCoreModule } from '../devices/devices-core.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import {
  passkeysShardMigrations,
  passkeysCatalogMigrations,
} from './adapters/migrations/index.ts';
import { PasskeysTenantMoveManifest } from './adapters/passkeys-tenant-move.manifest.ts';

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
