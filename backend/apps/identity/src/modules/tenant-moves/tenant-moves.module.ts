import { Module } from '@nestjs/common';
import {
  IdentityTenantDirectoryDescribeCall,
  IdentityTenantSagasCall,
  IdentityTenantMoveCalls,
} from '@contracts/identity';
import { ConfigModule } from '@platform/config/nest';
import { SagaModule, TenantSagasModule } from '@platform/saga/nest';
import {
  TenantMoveConfig,
  TenantMoves,
  TenantMoveTargets,
  type TenantMoveManifest,
  type TenantMoveSettings,
} from '@platform/tenant-move';
import {
  TenantDirectoryDescribeModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantMoveOptions } from './application/tenant-move-options.ts';
import { FinishTenantMoveUseCase } from './application/finish-tenant-move.use-case.ts';
import { IdentityTenantMoveListener } from './handlers/identity-tenant-move.listener.ts';
import { MoveTenantSaga } from './application/sagas/move-tenant/move-tenant.saga.ts';
import { StartTenantMoveUseCase } from './application/start-tenant-move.use-case.ts';
import { CleanUpTenantMovesUseCase } from './application/clean-up-tenant-moves.use-case.ts';
import { TenantMoveCleanupJob } from './handlers/tenant-move-cleanup.job.ts';
import { TenantMovesCoreModule } from './tenant-moves-core.module.ts';
import { TenantMovesInternalHandler } from './handlers/tenant-moves.internal.ts';
import { PlatformTenantMoveOrigins } from './adapters/platform-tenant-move-origins.ts';
import { TenantMoveOrigins } from './ports/tenant-move-origins.ts';

import { AccessModule } from '../access/access.module.ts';
import { ApiKeysModule } from '../api-keys/api-keys.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { DevicesModule } from '../devices/devices.module.ts';
import { InvitationsModule } from '../invitations/invitations.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { PasskeysModule } from '../passkeys/passkeys.module.ts';
import { PasswordsModule } from '../passwords/passwords.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { TenantsModule } from '../tenants/tenants.module.ts';
import { UsersModule } from '../users/users.module.ts';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { tenantMovesCatalogMigrations } from './adapters/migrations/index.ts';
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
 * calls. The listener of those calls lives in `TenantMoveModule`, which imports the modules it needs.
 */
@Module({
  imports: [
    TenantMovesCoreModule,
    TenantsCoreModule,
    ConfigModule.forFeature(TenantMoveConfig),
    SagaModule.forFeature([MoveTenantSaga]),
    TenantDirectoryDescribeModule.forFeature(
      IdentityTenantDirectoryDescribeCall,
    ),
    TenantSagasModule.forFeature(IdentityTenantSagasCall),
    TenantMoveModule.forFeature({
      calls: IdentityTenantMoveCalls,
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
      provide: TenantMoveOrigins,
      useFactory: (moves: TenantMoves) => new PlatformTenantMoveOrigins(moves),
      inject: [TenantMoves],
    },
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
    TenantMovesInternalHandler,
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
