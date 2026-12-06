import { Module } from '@nestjs/common';
import { SagaModule } from '@platform/saga/nest';
import { ChangeUserStatusUseCase } from './application/change-user-status.use-case.js';
import { ConfirmEmailChangeUseCase } from './application/confirm-email-change.use-case.js';
import { ConfirmEmailVerificationUseCase } from './application/confirm-email-verification.use-case.js';
import { DeleteAccountSaga } from './application/sagas/delete-account/delete-account.saga.js';
import { EraseUserUseCase } from './application/erase-user.use-case.js';
import { PurgeErasedUsersUseCase } from './application/purge-erased-users.use-case.js';
import { PurgeUserUseCase } from './application/purge-user.use-case.js';
import { RestoreUserUseCase } from './application/restore-user.use-case.js';
import { PurgeErasedUsersJob } from './handlers/purge-erased-users.job.js';
import { RegisterUserUseCase } from './application/register-user.use-case.js';
import { RequestEmailChangeUseCase } from './application/request-email-change.use-case.js';
import { ResendEmailVerificationUseCase } from './application/resend-email-verification.use-case.js';
import { StartAccountDeletionUseCase } from './application/start-account-deletion.use-case.js';
import { SweepReservedLookupsJob } from './handlers/sweep-reserved-lookups.job.js';
import { SweepReservedLookupsUseCase } from './application/sweep-reserved-lookups.use-case.js';
import { UpdateMyProfileUseCase } from './application/update-my-profile.use-case.js';
import { EmailProofStore } from './ports/email-proof-store.js';
import { EphemeralEmailProofStore } from './adapters/ephemeral-email-proof-store.js';
import { UsersController } from './handlers/users.controller.js';
import { UsersInternalHandler } from './handlers/users.internal.js';

import { UsersCoreModule } from './users-core.module.js';
import { AccessCoreModule } from '../access/access-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { AuthenticationModule } from '../authentication/authentication.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { InvitationsModule } from '../invitations/invitations.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.js';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.js';
import { SagasModule } from '../sagas/sagas.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import {
  usersShardMigrations,
  usersCatalogMigrations,
} from './adapters/migrations/index.js';
import { UsersTenantMoveManifest } from './adapters/users-tenant-move.manifest.js';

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
