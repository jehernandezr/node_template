import { Module } from '@nestjs/common';
import { IdentityTenantMoveOperations } from '@contracts/identity';
import { ConfigModule } from '@platform/config/nest';
import { SagaModule } from '@platform/saga/nest';
import {
  TenantMoveConfig,
  TenantMoveTargets,
  type TenantMoveManifest,
  type TenantMoveSettings,
} from '@platform/tenant-move';
import { TenantMoveModule } from '@platform/tenant-move/nest';
import { TenantMoveOptions } from './application/tenant-move-options.js';
import { FinishTenantMoveUseCase } from './application/use-cases/finish-tenant-move.use-case.js';
import { IdentityTenantMoveListener } from './handlers/internal/identity-tenant-move.listener.js';
import { MoveTenantSaga } from './application/sagas/move-tenant/move-tenant.saga.js';
import { StartTenantMoveUseCase } from './application/use-cases/start-tenant-move.use-case.js';
import { CleanUpTenantMovesUseCase } from './application/use-cases/clean-up-tenant-moves.use-case.js';
import { TenantMoveCleanupJob } from './handlers/jobs/tenant-move-cleanup.job.js';
import { TenantMovesCoreModule } from './tenant-moves-core.module.js';
import { TenantMovesInternalOperations } from './handlers/internal/tenant-moves.internal-operations.js';

import { AccessModule } from '../access/access.module.js';
import { ApiKeysModule } from '../api-keys/api-keys.module.js';
import { AuthenticationModule } from '../authentication/authentication.module.js';
import { DevicesModule } from '../devices/devices.module.js';
import { InvitationsModule } from '../invitations/invitations.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { PasskeysModule } from '../passkeys/passkeys.module.js';
import { PasswordsModule } from '../passwords/passwords.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { UsersModule } from '../users/users.module.js';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.js';
import { SagasModule } from '../sagas/sagas.module.js';
import { TenantsCoreModule } from '../tenants/tenants-core.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { tenantMovesCatalogMigrations } from './adapters/persistence/migrations/index.js';
// generated:modules:imports

/** The manifests of identity's modules in copy order: `users` first, because the tables of its users hang off it. */
const IDENTITY_TENANT_MOVE_MANIFESTS: readonly TenantMoveManifest[] = [
  UsersModule.tenantMoveManifest,
  PasswordsModule.tenantMoveManifest,
  AuthenticationModule.tenantMoveManifest,
  DevicesModule.tenantMoveManifest,
  MfaModule.tenantMoveManifest,
  PasskeysModule.tenantMoveManifest,
  SessionsModule.tenantMoveManifest,
  TenantsModule.tenantMoveManifest,
  AccessModule.tenantMoveManifest,
  InvitationsModule.tenantMoveManifest,
  ApiKeysModule.tenantMoveManifest,
  // generated:modules:manifests
];

/**
 * Tenant moves: the `MoveTenant` saga, its log, the source cleanup and identity's move
 * operations. The listener of those operations lives in `TenantMoveModule`, which imports the modules it needs.
 */
@Module({
  imports: [
    TenantMovesCoreModule,
    SagasModule,
    TenantsCoreModule,
    ConfigModule.forFeature(TenantMoveConfig),
    SagaModule.forFeature([MoveTenantSaga]),
    TenantMoveModule.forFeature({
      operations: IdentityTenantMoveOperations,
      manifests: IDENTITY_TENANT_MOVE_MANIFESTS,
      listener: IdentityTenantMoveListener,
      imports: [
        TenantMovesCoreModule,
        TenantsCoreModule,
        UsersCoreModule,
        PasskeysCoreModule,
        ApiKeysModule,
      ],
    }),
  ],
  providers: [
    {
      provide: TenantMoveTargets,
      useFactory: (settings: TenantMoveSettings) =>
        new TenantMoveTargets(settings.TENANT_MOVE_TARGETS),
      inject: [TenantMoveConfig.token],
    },
    {
      provide: TenantMoveOptions,
      useFactory: (settings: TenantMoveSettings) =>
        new TenantMoveOptions(settings),
      inject: [TenantMoveConfig.token],
    },
    StartTenantMoveUseCase,
    FinishTenantMoveUseCase,
    TenantMovesInternalOperations,
    TenantMoveCleanupJob,
    CleanUpTenantMovesUseCase,
  ],
})
export class TenantMovesModule {
  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = tenantMovesCatalogMigrations;

  /** The manifests of identity's modules, in the order a move copies their tables. */
  static readonly manifests = IDENTITY_TENANT_MOVE_MANIFESTS;
}
