import { Module } from '@nestjs/common';
import { SagaModule } from '@platform/saga/nest';
import { ChangeUserStatusUseCase } from './application/change-user-status.use-case.ts';
import { ConfirmEmailChangeUseCase } from './application/confirm-email-change.use-case.ts';
import { ConfirmEmailVerificationUseCase } from './application/confirm-email-verification.use-case.ts';
import { DeleteAccountSaga } from './application/sagas/delete-account/delete-account.saga.ts';
import { EraseUserUseCase } from './application/erase-user.use-case.ts';
import { PurgeErasedUsersUseCase } from './application/purge-erased-users.use-case.ts';
import { PurgeUserUseCase } from './application/purge-user.use-case.ts';
import { RestoreUserUseCase } from './application/restore-user.use-case.ts';
import { PurgeErasedUsersJob } from './handlers/purge-erased-users.job.ts';
import { RegisterUserUseCase } from './application/register-user.use-case.ts';
import { RequestEmailChangeUseCase } from './application/request-email-change.use-case.ts';
import { ResendEmailVerificationUseCase } from './application/resend-email-verification.use-case.ts';
import { StartAccountDeletionUseCase } from './application/start-account-deletion.use-case.ts';
import { SweepReservedLookupsJob } from './handlers/sweep-reserved-lookups.job.ts';
import { SweepReservedLookupsUseCase } from './application/sweep-reserved-lookups.use-case.ts';
import { UpdateMyProfileUseCase } from './application/update-my-profile.use-case.ts';
import { EmailProofStore } from './ports/email-proof-store.ts';
import { EphemeralEmailProofStore } from './adapters/ephemeral-email-proof-store.ts';
import { UsersController } from './handlers/users.controller.ts';
import { UsersInternalHandler } from './handlers/users.internal.ts';

import { UsersCoreModule } from './users-core.module.ts';
import { AccessCoreModule } from '../access/access-core.module.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { DevicesCoreModule } from '../devices/devices-core.module.ts';
import { InvitationsModule } from '../invitations/invitations.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.ts';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.ts';
import { SagasModule } from '../sagas/sagas.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import {
  usersShardMigrations,
  usersCatalogMigrations,
} from './adapters/migrations/index.ts';
import { UsersTenantMoveManifest } from './adapters/users-tenant-move.manifest.ts';

/** Users, registration, email verification and change, profile, suspension and account deletion. */
@Module({
  imports: [
    UsersCoreModule,
    AccessCoreModule,
    AlertsModule,
    AuthenticationModule,
    DevicesCoreModule,
    InvitationsModule,
    MfaModule,
    PasskeysCoreModule,
    PasswordsCoreModule,
    SagasModule,
    SessionsModule,
    SagaModule.forFeature([DeleteAccountSaga]),
  ],
  controllers: [UsersController],
  providers: [
    { provide: EmailProofStore, useClass: EphemeralEmailProofStore },
    RegisterUserUseCase,
    ConfirmEmailVerificationUseCase,
    ResendEmailVerificationUseCase,
    UpdateMyProfileUseCase,
    RequestEmailChangeUseCase,
    ConfirmEmailChangeUseCase,
    ChangeUserStatusUseCase,
    EraseUserUseCase,
    RestoreUserUseCase,
    PurgeUserUseCase,
    PurgeErasedUsersUseCase,
    PurgeErasedUsersJob,
    StartAccountDeletionUseCase,
    SweepReservedLookupsJob,
    SweepReservedLookupsUseCase,
    UsersInternalHandler,
  ],
})
export class UsersModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = usersShardMigrations;

  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = usersCatalogMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new UsersTenantMoveManifest();
}
